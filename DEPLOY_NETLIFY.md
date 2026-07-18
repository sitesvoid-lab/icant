# Deploy privado — GitHub + Netlify

## 1. GitHub

Crie um repositório privado e envie **o conteúdo da pasta do projeto**, não o arquivo ZIP.

```bash
git init
git add .
git commit -m "ICANT Netlify ZeroEnv"
git branch -M main
git remote add origin URL_DO_REPOSITORIO_PRIVADO
git push -u origin main
```

O `.gitignore` impede o envio de `node_modules`, `dist`, arquivos locais do Netlify e logs.

## 2. Netlify

1. Entre em **Add new project**.
2. Selecione **Import an existing project**.
3. Conecte o GitHub e escolha o repositório privado da ICANT.
4. Não altere as configurações detectadas:

| Campo | Valor |
|---|---|
| Build command | `npm run build` |
| Publish directory | `dist` |
| Functions directory | `netlify/functions` |
| Node | `22` |

5. A seção de variáveis de ambiente deve permanecer vazia.
6. Clique em **Deploy**.

## 3. Ativação única do ADM

1. Abra `https://SEU-SITE.netlify.app/#admin`.
2. Informe o código de ativação recebido separadamente.
3. Cadastre nome, e-mail e uma nova senha forte.
4. Guarde a senha em um gerenciador de senhas.

O código de ativação só funciona enquanto nenhum administrador existir. Depois disso, o acesso exige o e-mail e a senha criados.

## 4. Domínio e operação

- O domínio pode ser conectado depois em **Domain management** sem mudar o código.
- Publique alterações com `git push`; o Netlify fará novo deploy e manterá os dados do painel.
- Use **Segurança & backup > Exportar JSON** regularmente.
- Se trocar de projeto no Netlify, os dados não migram automaticamente: exporte no projeto antigo e restaure no novo.

## Solução rápida de problemas

| Sintoma | Ação |
|---|---|
| A loja abre, mas o ADM diz que a API está indisponível | Confirme que o deploy veio do repositório completo e que `netlify/functions/api.mjs` existe. |
| Imagem recusada | Use PNG, JPG, WebP, GIF, AVIF ou SVG seguro de até 3 MB. |
| Login bloqueado | Aguarde 15 minutos após cinco tentativas incorretas. |
| Mudança não apareceu | Clique em **Sincronizar** no painel e atualize a loja. |
| Código de ativação diz que o painel já foi ativado | Entre com o administrador criado; a ativação é propositalmente única. |
