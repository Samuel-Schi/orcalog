-- Trilha de boas-vindas do posto (videos obrigatorios no primeiro acesso).
-- Execute como ADMIN no database01 ("Executar script", F5). Nao precisa trocar nada. Pode rodar mais de uma vez.
--
-- O que faz:
--   - Acrescenta na tabela de usuarios do Portal AT, ADMIN.POSTO_USER (a do cadastro / check_user):
--       TRILHA_OK     'S'/'N'  -> o "check": concluiu a trilha. Usuario novo nasce 'N' (DEFAULT) e faz a trilha.
--       TRILHA_OK_EM  DATE     -> quando concluiu.
--       TRILHA_VIDEOS VARCHAR2 -> codigos dos videos ja vistos ('ET1-V01,ET1-V02,...'): guarda o progresso (%).
--   - Endpoints (o portal chama pela Function trilha-pa):
--       GET  /ords/admin/trilha_pa/progresso?usuario=FULANO -> {"items":[{"usuario","trilha_ok","trilha_ok_em","trilha_videos"}]}
--       POST /ords/admin/trilha_pa/progresso  <- {"usuario":"FULANO","videos":"ET1-V01,ET1-V02","concluida":"N"}
--   Nao mexe no check_user nem no register_posto.
--
-- Quem JA usa o portal: com l_so_novos = TRUE (padrao) eles ficam marcados como concluidos e so quem se
-- cadastrar daqui para frente faz a trilha. Para obrigar TODO MUNDO, troque para FALSE antes de rodar.
-- (So vale na primeira vez, quando a coluna e criada; rodar de novo nao mexe em ninguem.)

SET SERVEROUTPUT ON

DECLARE
  l_so_novos CONSTANT BOOLEAN := TRUE;

  l_tabela  VARCHAR2(261);
  l_qtd     PLS_INTEGER;
  l_lista   VARCHAR2(4000);
  l_criou   BOOLEAN := FALSE;

  PROCEDURE coluna(p_nome VARCHAR2, p_def VARCHAR2) IS
    l_existe PLS_INTEGER;
  BEGIN
    SELECT COUNT(*) INTO l_existe FROM ALL_TAB_COLUMNS
     WHERE OWNER = 'ADMIN' AND TABLE_NAME = SUBSTR(l_tabela, 7) AND COLUMN_NAME = p_nome;
    IF l_existe = 0 THEN
      EXECUTE IMMEDIATE 'ALTER TABLE ' || l_tabela || ' ADD (' || p_nome || ' ' || p_def || ')';
      IF p_nome = 'TRILHA_OK' THEN l_criou := TRUE; END IF;
    END IF;
  END;
BEGIN
  -- 1) Tabela de usuarios do portal (a do cadastro / check_user). O login fica na coluna USUARIO.
  l_tabela := 'ADMIN.POSTO_USER';
  SELECT COUNT(*) INTO l_qtd FROM ALL_TAB_COLUMNS WHERE OWNER = 'ADMIN' AND TABLE_NAME = 'POSTO_USER' AND COLUMN_NAME = 'USUARIO';
  IF l_qtd = 0 THEN
    SELECT LISTAGG(COLUMN_NAME, ', ') WITHIN GROUP (ORDER BY COLUMN_ID) INTO l_lista
      FROM ALL_TAB_COLUMNS WHERE OWNER = 'ADMIN' AND TABLE_NAME = 'POSTO_USER';
    RAISE_APPLICATION_ERROR(-20001, 'ADMIN.POSTO_USER ' || CASE WHEN l_lista IS NULL THEN 'nao existe'
      ELSE 'nao tem a coluna USUARIO. Colunas: ' || l_lista END);
  END IF;
  DBMS_OUTPUT.PUT_LINE('Tabela de usuarios: ' || l_tabela);

  -- 2) Colunas novas.
  coluna('TRILHA_OK', q'[CHAR(1) DEFAULT 'N' NOT NULL CONSTRAINT CK_TRILHA_OK CHECK (TRILHA_OK IN ('S', 'N'))]');
  coluna('TRILHA_OK_EM', 'DATE');
  coluna('TRILHA_VIDEOS', 'VARCHAR2(500)');
  EXECUTE IMMEDIATE 'COMMENT ON COLUMN ' || l_tabela || q'[.TRILHA_OK IS 'S = concluiu a trilha de videos do Portal AT; N = faz no proximo acesso']';
  EXECUTE IMMEDIATE 'COMMENT ON COLUMN ' || l_tabela || q'[.TRILHA_VIDEOS IS 'Videos da trilha ja vistos, separados por virgula']';

  IF l_criou AND l_so_novos THEN
    EXECUTE IMMEDIATE 'UPDATE ' || l_tabela || q'[ SET TRILHA_OK = 'S', TRILHA_OK_EM = SYSDATE]';
    DBMS_OUTPUT.PUT_LINE('Usuarios que ja existiam marcados como concluidos: ' || SQL%ROWCOUNT);
  END IF;

  -- 3) Procedure do POST: grava o progresso; com concluida = 'S' marca o check (fica a data da primeira conclusao).
  EXECUTE IMMEDIATE REPLACE(q'~
CREATE OR REPLACE PROCEDURE ADMIN.TRILHA_PA_SALVAR (p_body IN CLOB) AS
  l_usuario   VARCHAR2(200);
  l_videos    VARCHAR2(4000);
  l_concluida VARCHAR2(10);
  l_erro      VARCHAR2(4000);

  PROCEDURE responder(p_status PLS_INTEGER, p_json VARCHAR2) IS
  BEGIN
    OWA_UTIL.status_line(p_status, NULL, FALSE);
    OWA_UTIL.mime_header('application/json', FALSE);
    OWA_UTIL.http_header_close;
    HTP.prn(p_json);
  END;
BEGIN
  APEX_JSON.PARSE(p_body);
  l_usuario   := UPPER(TRIM(APEX_JSON.GET_VARCHAR2('usuario')));
  l_videos    := UPPER(REPLACE(TRIM(APEX_JSON.GET_VARCHAR2('videos')), ' ', ''));
  l_concluida := UPPER(TRIM(APEX_JSON.GET_VARCHAR2('concluida')));

  IF l_usuario IS NULL THEN RAISE_APPLICATION_ERROR(-20001, 'informe o usuario'); END IF;
  IF l_videos IS NOT NULL AND (LENGTH(l_videos) > 500 OR NOT REGEXP_LIKE(l_videos, '^ET[0-9]-V[0-9]{2}(,ET[0-9]-V[0-9]{2})*$')) THEN
    RAISE_APPLICATION_ERROR(-20001, 'lista de videos invalida');
  END IF;
  IF NVL(l_concluida, 'N') NOT IN ('S', 'N') THEN RAISE_APPLICATION_ERROR(-20001, 'concluida deve ser S ou N'); END IF;

  UPDATE #TABELA#
     SET TRILHA_VIDEOS = l_videos,
         TRILHA_OK     = CASE WHEN l_concluida = 'S' THEN 'S' ELSE TRILHA_OK END,
         TRILHA_OK_EM  = CASE WHEN l_concluida = 'S' THEN NVL(TRILHA_OK_EM, SYSDATE) ELSE TRILHA_OK_EM END
   WHERE UPPER(USUARIO) = l_usuario;

  IF SQL%ROWCOUNT = 0 THEN
    ROLLBACK;
    responder(404, '{"error":"TRILHA: usuario nao encontrado"}');
    RETURN;
  END IF;
  COMMIT;
  responder(200, '{"ok":true}');
EXCEPTION
  WHEN OTHERS THEN
    ROLLBACK;
    l_erro := REPLACE(REGEXP_REPLACE(SQLERRM, '^ORA-[0-9]{5}: ', ''), '"', '''');
    responder(CASE WHEN SQLCODE = -20001 THEN 400 ELSE 500 END, '{"error":"TRILHA: ' || l_erro || '"}');
END;~', '#TABELA#', l_tabela);

  -- 4) Modulo ORDS proprio (nao mexe no apis_gestao_at_1).
  -- Só cria o módulo na primeira vez: DEFINE_MODULE recriaria o módulo e apagaria o /trilha_pa/postos
  -- (aba "Trilha dos postos" do Orçamento AT, magalog-system: src/pages/OrcamentoAT/docs/trilha_postos.sql).
  SELECT COUNT(*) INTO l_qtd FROM USER_ORDS_MODULES WHERE NAME = 'trilha_pa';
  IF l_qtd = 0 THEN
    ORDS.DEFINE_MODULE(p_module_name => 'trilha_pa', p_base_path => '/trilha_pa/', p_items_per_page => 0);
  END IF;
  ORDS.DEFINE_TEMPLATE(p_module_name => 'trilha_pa', p_pattern => 'progresso');
  ORDS.DEFINE_HANDLER(
    p_module_name    => 'trilha_pa',
    p_pattern        => 'progresso',
    p_method         => 'GET',
    p_source_type    => 'json/collection',
    p_items_per_page => 0,
    p_source         => 'SELECT USUARIO AS "usuario", TRILHA_OK AS "trilha_ok", '
                     || q'[TO_CHAR(TRILHA_OK_EM, 'YYYY-MM-DD"T"HH24:MI:SS') AS "trilha_ok_em", TRILHA_VIDEOS AS "trilha_videos" ]'
                     || 'FROM ' || l_tabela || ' WHERE UPPER(USUARIO) = UPPER(TRIM(:usuario))');
  ORDS.DEFINE_HANDLER(
    p_module_name => 'trilha_pa',
    p_pattern     => 'progresso',
    p_method      => 'POST',
    p_source_type => 'plsql/block',
    p_source      => 'BEGIN ADMIN.TRILHA_PA_SALVAR(p_body => :body_text); END;');
  COMMIT;
  DBMS_OUTPUT.PUT_LINE('Pronto: colunas TRILHA_OK, TRILHA_OK_EM e TRILHA_VIDEOS em ' || l_tabela || ' e endpoint /trilha_pa/progresso.');
END;
/

-- Conferencias:
-- SELECT USUARIO, TRILHA_OK, TRILHA_OK_EM, TRILHA_VIDEOS FROM ADMIN.POSTO_USER ORDER BY TRILHA_OK, USUARIO;
-- SELECT STATUS FROM USER_OBJECTS WHERE OBJECT_NAME = 'TRILHA_PA_SALVAR';     -- tem que ser VALID
-- Obrigar alguem a (re)fazer: UPDATE ADMIN.POSTO_USER SET TRILHA_OK = 'N', TRILHA_VIDEOS = NULL WHERE UPPER(USUARIO) = 'FULANO'; COMMIT;
-- Testar: https://g6ddac1ab68a179-database01.adb.sa-saopaulo-1.oraclecloudapps.com/ords/admin/trilha_pa/progresso?usuario=FULANO
