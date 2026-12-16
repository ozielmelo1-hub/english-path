# Login, progresso sincronizado e certificados

Os dois cursos usam **um único projeto Supabase**. A hospedagem dos sites continua no GitHub Pages.

## 1. Criar o projeto
1. Crie uma conta em https://supabase.com e um projeto gratuito.
2. No painel do projeto, abra **SQL Editor**.
3. Abra o arquivo \`supabase/schema.sql\` deste repositório, copie todo o conteúdo e execute uma vez no SQL Editor. O mesmo script atende aos dois cursos.

## 2. Conectar os sites
1. No Supabase, abra **Project Settings → API Keys** (ou a área de API do projeto).
2. Copie o **Project URL** e a **Publishable key**. Se a interface ainda mostrar a chave pública legada, use a chave \`anon\`.
3. Em cada repositório, abra \`supabase-config.js\` e preencha \`url\` e \`publishableKey\` com esses dois valores.
4. Nunca use a chave \`service_role\` ou qualquer chave \`secret\` no navegador ou no GitHub.

## 3. Configurar confirmação de e-mail
Em **Authentication → URL Configuration**, adicione estas URLs à lista de Redirect URLs:
- https://ozielmelo1-hub.github.io/english-path/
- https://ozielmelo1-hub.github.io/Hebraico-biblico/

Mantenha a confirmação de e-mail ativada. O aluno cria a conta, confirma pelo e-mail e depois entra na plataforma.

## 4. Como funciona
- O mesmo login funciona nos dois cursos.
- Cada aluno só pode consultar e alterar o próprio progresso (políticas RLS).
- O progresso é sincronizado entre dispositivos quando o aluno entra na conta.
- Para o certificado, é necessário concluir todas as atividades e obter pelo menos 70% na avaliação final.
- O certificado é emitido pela plataforma independente e não equivale a diploma ou certificação oficial reconhecida pelo MEC.

## 5. Publicação
Depois de preencher \`supabase-config.js\` nos dois repositórios, o GitHub Actions publicará automaticamente as alterações.
