# Recanto da Piscina — primeira versão do site

Este é o código-fonte de uma primeira versão responsiva do site. Ele ainda **não está publicado** e só se conecta ao Supabase depois da configuração abaixo.

## O que já está incluído
- Página pública com diária de R$ 450, horário 08h–18h e sinal de R$ 225.
- Formulário que cria solicitações com status `pendente`.
- Área do proprietário com login Supabase.
- Lista de reservas e ações para aprovar/recusar.
- Consulta pública apenas das datas aprovadas, sem expor nome ou telefone.

## Antes de conectar: conferir o banco
A tabela `public.reservas` deve ter as colunas:
`id`, `nome_cliente`, `telefone`, `data_reserva`, `observacoes`, `valor_total`, `valor_sinal`, `status`, `criado_em`.

O projeto Supabase deve ter RLS ativo. As políticas de leitura e atualização do proprietário devem restringir pelo UID do proprietário. A política de inserção pública deve aceitar somente `status = 'pendente'`, datas atuais/futuras e os valores definidos.

### Adicionar a função de calendário
1. Abra Supabase > SQL Editor.
2. Crie uma consulta nova.
3. Cole o conteúdo de `supabase-setup.sql`.
4. Execute.
A função retorna somente datas aprovadas; não retorna dados dos clientes.

## Configurar a conexão
1. Na pasta do projeto, copie `.env.example` e renomeie a cópia para `.env`.
2. No Supabase, obtenha a Project URL e a chave publicável (`sb_publishable_...`).
3. Preencha o `.env` assim:

```env
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_SUA_CHAVE
```

Use somente a chave publicável no frontend. **Nunca coloque `sb_secret_...`, `service_role` ou senha do banco no `.env` do site.** Não envie essas credenciais a terceiros.

## Executar localmente
É necessário um computador com Node.js instalado:

```bash
npm install
npm run dev
```

Para gerar a versão de produção:

```bash
npm run build
```

A pasta `dist` será criada e poderá ser publicada no Vercel.

## Importante antes de abrir ao público
- Testar login do proprietário.
- Testar solicitação de reserva como visitante.
- Testar aprovação e recusa.
- Testar bloqueio de uma data já aprovada.
- Confirmar as políticas RLS diretamente no Supabase.
- Configurar URL de redirecionamento de autenticação caso necessário.

A interface é um ponto de partida funcional, mas ainda precisa ser configurada, testada e publicada. A confirmação de pagamento PIX continua sendo manual pelo proprietário.
