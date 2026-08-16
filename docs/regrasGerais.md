# Desenvolvimento completo do e-commerce "Vi amor doces"

## 1. Objetivo

Desenvolva uma aplicação web completa, responsiva e pronta para produção para a empresa de confeitaria **"Vi amor doces"**.

A empresa trabalha com:

* Doces para aniversários e festas;
* Brigadeiros e doces gourmet;
* Copos da felicidade;
* Bolos e tortas;
* Kits e combos;
* Encomendas personalizadas;
* Presentes;
* Outros produtos de confeitaria.

A aplicação deve funcionar como um **e-commerce completo**, mas também como um pequeno sistema de gestão da confeitaria.

O sistema deve ser desenvolvido de maneira profissional, modular, segura, responsiva e preparada para crescimento futuro.

---

# 2. Stack obrigatória/preferencial

Utilize:

### Frontend

* React;
* TypeScript;
* Vite;
* Tailwind CSS;
* Componentes reutilizáveis;
* Design responsivo, com prioridade para dispositivos móveis;
* PWA, se possível.

### Backend / infraestrutura

Utilizar inicialmente:

* Supabase;
* PostgreSQL;
* Supabase Auth;
* Supabase Storage;
* Supabase Edge Functions quando necessário;
* Row Level Security (RLS).

### Hospedagem

O frontend deverá ser preparado para hospedagem gratuita no:

**Cloudflare Pages**

Não utilizar servidor VPS pago.

A aplicação deve ser construída de forma que possa futuramente migrar para infraestrutura própria sem necessidade de reescrever todo o sistema.

---

# 3. Identidade visual

Criar uma identidade visual delicada, moderna, artesanal e profissional.

Nome:

**Vi amor doces**

Conceito:

> Doces feitos com amor para adoçar momentos especiais.

Utilizar como direção visual:

* Rosa;
* Rosa claro;
* Creme;
* Marrom;
* Chocolate;
* Pequenos detalhes dourados;
* Corações;
* Elementos de confeitaria;
* Tipografia elegante combinada com uma fonte manuscrita;
* Bordas arredondadas;
* Cards suaves;
* Fotografias grandes dos produtos.

A interface não deve parecer infantil.

Deve transmitir:

**artesanal + elegante + afetivo + moderno + confiável.**

Criar também componentes preparados para receber posteriormente a logo oficial da empresa.

---

# 4. Tipos de usuário

Criar controle de acesso baseado em perfis.

## 4.1 Cliente

Pode:

* Criar conta;
* Fazer login;
* Recuperar senha;
* Editar seus dados;
* Cadastrar endereços;
* Comprar produtos;
* Adicionar produtos aos favoritos;
* Criar carrinho;
* Fazer pedidos;
* Acompanhar pedidos;
* Visualizar histórico;
* Pagar;
* Acumular pontos;
* Resgatar benefícios;
* Avaliar produtos;
* Avaliar pedidos;
* Visualizar avaliações realizadas;
* Utilizar cupons;
* Visualizar aniversário;
* Receber benefícios de fidelidade.

---

## 4.2 Administrador / Proprietário

Possui acesso completo.

Pode:

* Gerenciar usuários;
* Gerenciar clientes;
* Gerenciar funcionários;
* Gerenciar entregadores;
* Gerenciar produtos;
* Gerenciar categorias;
* Gerenciar estoque;
* Gerenciar pedidos;
* Gerenciar pagamentos;
* Gerenciar entregas;
* Gerenciar avaliações;
* Gerenciar fidelidade;
* Gerenciar cupons;
* Gerenciar promoções;
* Gerenciar banners;
* Gerenciar fotos;
* Gerenciar configurações;
* Gerenciar horários;
* Configurar entrega;
* Configurar formas de pagamento;
* Visualizar relatórios;
* Visualizar dashboard;
* Alterar status dos pedidos;
* Confirmar pagamentos;
* Confirmar entregas.

---

## 4.3 Funcionário

Criar perfil intermediário.

Permissões configuráveis pelo administrador.

Inicialmente permitir:

* Visualizar pedidos;
* Atualizar produção;
* Alterar status para "Em preparação";
* Alterar status para "Pronto";
* Visualizar agenda;
* Visualizar produtos.

Não permitir acesso a configurações críticas sem autorização.

---

## 4.4 Entregador

O entregador terá cadastro próprio no sistema.

Deve acessar pelo celular.

Ele poderá:

* Fazer login;
* Visualizar somente entregas atribuídas a ele;
* Visualizar nome do cliente;
* Visualizar telefone necessário para contato;
* Visualizar endereço de entrega;
* Abrir endereço no mapa;
* Visualizar valor da entrega/pedido quando necessário;
* Iniciar entrega;
* Marcar "Saiu para entrega";
* Marcar "Entrega realizada";
* Informar quem recebeu;
* Inserir observação;
* Opcionalmente anexar foto como comprovante;
* Confirmar recebimento do pagamento caso essa permissão seja concedida pelo administrador.

O entregador NÃO pode visualizar:

* Outros clientes;
* Todos os pedidos;
* Faturamento geral;
* Relatórios;
* Configurações;
* Dados administrativos;
* Dados financeiros desnecessários.

Implementar essa restrição também no banco através de RLS, e não apenas no frontend.

---

# 5. Cadastro de cliente

O cadastro deverá exigir obrigatoriamente:

* Nome completo;
* CPF;
* E-mail;
* Senha;
* Número de telefone/celular.

Campos obrigatórios:

```text
Nome completo *
CPF *
E-mail *
Telefone/Celular *
Senha *
Confirmar senha *
```

## CPF

O CPF deve:

* Aceitar somente CPF válido;
* Validar os dígitos verificadores;
* Ser armazenado de maneira consistente;
* Não permitir dois usuários com o mesmo CPF;
* Possuir índice/constraint de unicidade;
* Ser protegido por regras de acesso.

Criar máscara no frontend:

`000.000.000-00`

Mas armazenar preferencialmente somente os números no banco:

`00000000000`

Não confiar apenas na validação frontend.

O backend/banco também deve validar.

---

# 6. Telefone

O telefone/celular também é obrigatório.

Aceitar:

* Telefones fixos;
* Celulares brasileiros.

Criar máscara apropriada.

Exemplo:

`(19) 99999-9999`

Armazenar de maneira padronizada.

O número deverá possuir índice de unicidade quando aplicável à regra de negócio.

---

# 7. LGPD e segurança dos dados

Como o sistema armazenará CPF, telefone, endereço e dados pessoais, implementar boas práticas de proteção de dados.

Nunca expor CPF ou dados pessoais desnecessariamente.

Implementar:

* RLS;
* Princípio do menor privilégio;
* Controle de acesso por perfil;
* Validação server-side;
* Sanitização;
* Proteção contra SQL Injection;
* Proteção contra XSS;
* Proteção contra CSRF quando aplicável;
* Rate limiting onde necessário;
* Logs de ações administrativas;
* Não armazenar senhas diretamente;
* Utilizar Supabase Auth para autenticação;
* Não expor Service Role Key no frontend;
* Nunca colocar secrets no código;
* Utilizar variáveis de ambiente.

Criar também estrutura para:

* Consentimento de uso de dados;
* Política de privacidade;
* Termos de uso.

---

# 8. Autenticação

Implementar:

* Cadastro;
* Login;
* Logout;
* Recuperação de senha;
* Alteração de senha;
* Verificação de e-mail;
* Sessão persistente;
* Controle de sessão;
* Proteção das rotas.

Opcionalmente preparar estrutura para login social futuro.

---

# 9. Página inicial

Criar uma Home moderna contendo:

### Hero

Logo:

**Vi amor doces ❤️**

Texto:

> Doces feitos com amor para adoçar seus melhores momentos.

Botões:

**Ver produtos**

**Fazer pedido**

### Categorias

* Docinhos;
* Brigadeiros;
* Copos da felicidade;
* Bolos;
* Kits;
* Festas;
* Presentes.

### Produtos em destaque

Exibir cards com:

* Foto;
* Nome;
* Descrição curta;
* Preço;
* Avaliação;
* Botão adicionar ao carrinho.

### Benefícios

Exibir:

❤️ Feito com amor

🍫 Ingredientes selecionados

🎂 Encomendas para festas

🚚 Entrega

### Instagram

Criar seção para divulgação do Instagram da empresa.

Instagram:

https://www.instagram.com/viamordoces

Não inventar seguidores, avaliações ou informações que não tenham sido fornecidas.

---

# 10. Catálogo de produtos

Criar:

* Categorias;
* Busca;
* Filtros;
* Ordenação;
* Produto em destaque;
* Promoções.

Cada produto deve possuir:

* Nome;
* Slug;
* Descrição;
* Categoria;
* Fotos;
* Preço;
* Preço promocional;
* Estoque;
* Estoque mínimo;
* Ativo/inativo;
* Peso/tamanho opcional;
* Unidade;
* Tempo de preparo;
* Aceita encomenda;
* Aceita pagamento na entrega;
* Necessita pagamento antecipado;
* Ordem de exibição.

---

# 11. Carrinho

Implementar carrinho completo.

Permitir:

* Adicionar;
* Remover;
* Alterar quantidade;
* Observações por item;
* Subtotal;
* Desconto;
* Taxa de entrega;
* Total.

O carrinho deve persistir para usuário autenticado.

---

# 12. Checkout

Criar checkout em etapas:

### Etapa 1 — Dados

* Nome;
* Telefone;
* Endereço.

### Etapa 2 — Entrega

Opções:

* Entrega;
* Retirada no local.

### Etapa 3 — Data e horário

Permitir selecionar:

* Data;
* Faixa de horário.

O sistema deve respeitar horários de funcionamento e capacidade de produção configurados pelo administrador.

### Etapa 4 — Pagamento

Oferecer:

1. PIX;
2. Cartão online;
3. Pagamento na entrega.

---

# 13. PIX direto para o proprietário

O PIX deverá ser projetado para permitir pagamento diretamente na conta bancária da Vi amor doces.

Não utilizar obrigatoriamente intermediador para PIX.

Criar configuração administrativa:

```text
Chave Pix
Nome do recebedor
Banco
Agência
Conta
```

Preferencialmente gerar QR Code/Pix Copia e Cola específico para o pedido.

O sistema deve registrar:

```text
payment_method = PIX_DIRECT
payment_status = PENDING
```

Após pagamento:

```text
payment_status = PAID
```

Preparar arquitetura para futura integração com API Pix do banco.

Caso não exista integração bancária na primeira versão, permitir confirmação manual pelo administrador.

O cliente poderá clicar:

**"Já fiz o pagamento"**

Isso NÃO deve automaticamente considerar o pagamento confirmado.

Deve ficar:

**Aguardando confirmação**

até confirmação automática ou manual.

---

# 14. Cartão online

Utilizar inicialmente um intermediador como Mercado Pago.

O cartão deve ser processado pelo intermediador.

Não armazenar dados de cartão no sistema.

Registrar somente:

* ID da transação;
* status;
* valor;
* método;
* informações necessárias para conciliação.

Implementar webhook para atualização automática do pagamento.

---

# 15. Pagamento na entrega

Criar opção:

**Pagamento na entrega**

Não haverá cobrança pelo sistema.

Permitir selecionar preferência:

* Dinheiro;
* PIX na entrega;
* Cartão na entrega;
* Não informado.

Registrar:

```text
payment_method = ON_DELIVERY
payment_status = PENDING
```

Após recebimento:

```text
payment_status = PAID
```

O administrador deve poder confirmar manualmente.

Opcionalmente permitir ao entregador confirmar o pagamento, se o administrador conceder essa permissão.

---

# 16. Pedido

Criar entidade de pedido.

Cada pedido deve possuir:

* Número;
* Cliente;
* Itens;
* Quantidades;
* Valores;
* Desconto;
* Cupom;
* Taxa de entrega;
* Total;
* Endereço;
* Data desejada;
* Horário;
* Observações;
* Forma de pagamento;
* Status do pagamento;
* Status do pedido;
* Tipo de entrega;
* Entregador;
* Serviço terceiro;
* Histórico.

---

# 17. Status do pedido

Não misturar status do pedido com status do pagamento.

Status do pedido:

```text
RECEIVED
CONFIRMED
PREPARING
READY
ASSIGNED_FOR_DELIVERY
OUT_FOR_DELIVERY
DELIVERED
CANCELLED
```

Status do pagamento:

```text
NOT_APPLICABLE
PENDING
PAID
AWAITING_MANUAL_CONFIRMATION
FAILED
REFUNDED
```

---

# 18. Entregas

Criar módulo específico de entrega.

Tipos:

```text
OWN_DELIVERY
OWNER
THIRD_PARTY
PICKUP
```

Para terceiros permitir:

* iFood;
* Uber;
* 99;
* Motoboy;
* Outro.

Não criar dependência de integração direta com iFood na primeira versão.

Registrar:

* serviço;
* código/rastreio;
* observação;
* responsável;
* data;
* hora.

---

# 19. Entregadores

Criar CRUD de entregadores.

Campos:

* Nome;
* CPF;
* Telefone;
* E-mail;
* Status;
* Foto;
* Observações;
* Pode confirmar pagamento;
* Pode visualizar valor do pedido;
* Ativo/inativo.

Permitir atribuir entrega a um entregador.

---

# 20. Comprovante de entrega

Permitir:

* Nome de quem recebeu;
* Observação;
* Foto opcional;
* Data/hora;
* Usuário que confirmou.

Criar histórico/auditoria.

---

# 21. Avaliações

Permitir avaliação somente para pedidos entregues.

O cliente pode avaliar:

* Produto;
* Pedido;
* Atendimento.

Escala:

⭐⭐⭐⭐⭐

Permitir comentário.

Evitar avaliações duplicadas.

Somente clientes que efetivamente compraram o produto podem avaliá-lo.

Administrador pode:

* visualizar;
* ocultar;
* moderar;
* responder.

---

# 22. Programa de fidelidade

Criar sistema de pontos.

Regra inicial configurável:

**R$ 1,00 = 1 ponto**

Permitir configurar:

* Pontos por compra;
* Pontos por avaliação;
* Pontos de cadastro;
* Pontos de aniversário;
* Bônus promocionais.

Criar carteira de pontos do cliente.

Exemplo:

```text
350 pontos

100 pontos → R$ 5
250 pontos → R$ 15
500 pontos → R$ 35
```

Essas regras devem ser configuráveis.

Registrar todas as movimentações de pontos em um ledger.

Nunca simplesmente alterar o saldo sem histórico.

---

# 23. Cupons

Criar sistema de cupons.

Tipos:

* Percentual;
* Valor fixo;
* Frete grátis;
* Primeira compra;
* Fidelidade.

Permitir:

* validade;
* limite de uso;
* limite por cliente;
* valor mínimo;
* produtos específicos;
* categorias específicas;
* ativo/inativo.

---

# 24. Favoritos

Cliente poderá favoritar produtos.

Criar página:

**Meus favoritos**

---

# 25. Perfil do cliente

Criar:

### Minha conta

* Dados pessoais;
* CPF;
* Telefone;
* E-mail;
* Endereços;
* Pedidos;
* Favoritos;
* Pontos;
* Avaliações;
* Cupons;
* Alterar senha.

---

# 26. Agenda da confeitaria

Criar calendário administrativo.

Exibir:

* Pedidos;
* Produção;
* Entregas;
* Retiradas;
* Encomendas.

Permitir visualizar por:

* Dia;
* Semana;
* Mês.

---

# 27. Dashboard administrativo

Criar dashboard com:

* Vendas do dia;
* Vendas do mês;
* Pedidos;
* Pedidos pendentes;
* Pedidos em produção;
* Entregas;
* Ticket médio;
* Produtos mais vendidos;
* Clientes;
* Pontos distribuídos;
* Avaliação média.

Criar gráficos simples e úteis.

---

# 28. Controle de estoque

Criar estoque básico.

Registrar:

* Produto;
* Quantidade;
* Estoque mínimo;
* Entrada;
* Saída;
* Ajuste;
* Motivo.

Quando um pedido for confirmado, permitir baixar estoque de acordo com a regra configurada.

Não assumir automaticamente que todos os produtos possuem estoque físico se a loja trabalhar sob encomenda.

---

# 29. Configurações

Criar área administrativa:

### Empresa

* Nome;
* Logo;
* Instagram;
* WhatsApp;
* Endereço;
* Horário.

### Pagamentos

* PIX;
* Cartão;
* Pagamento na entrega.

### Entrega

* Taxa;
* Regiões;
* Valor mínimo;
* Pedido mínimo;
* Horários.

### Fidelidade

* Pontuação;
* Benefícios.

### Pedidos

* Antecedência mínima;
* Limite diário;
* Valor mínimo.

---

# 30. WhatsApp

Adicionar botões de WhatsApp em pontos estratégicos.

Exemplos:

* Home;
* Produto;
* Carrinho;
* Pedido;
* Contato.

Permitir gerar mensagem pré-preenchida.

Exemplo:

> Olá! Gostaria de saber mais sobre o pedido #000153 da Vi amor doces.

---

# 31. SEO

Implementar:

* Title;
* Meta description;
* Open Graph;
* URLs amigáveis;
* Sitemap;
* Robots.txt;
* Dados estruturados quando apropriado.

Preparar para pesquisas como:

* doces para aniversário;
* brigadeiro gourmet;
* copo da felicidade;
* confeitaria;
* doces personalizados.

---

# 32. Responsividade

Prioridade:

1. Celular;
2. Tablet;
3. Desktop.

O painel do entregador deve ser especialmente otimizado para celular.

O checkout deve ser extremamente simples em telas pequenas.

---

# 33. PWA

Se possível implementar:

* Manifest;
* Ícone;
* Splash;
* Instalação no celular;
* Cache básico;
* Experiência semelhante a aplicativo.

---

# 34. Banco de dados

Criar migrations/schema completo.

No mínimo considerar tabelas:

```text
profiles
roles
user_roles
customers
employees
delivery_drivers
addresses
categories
products
product_images
inventory
inventory_movements
carts
cart_items
orders
order_items
order_status_history
payments
payment_transactions
deliveries
delivery_events
third_party_delivery_services
reviews
review_replies
favorites
loyalty_accounts
loyalty_transactions
loyalty_rewards
coupons
coupon_usages
business_settings
opening_hours
notifications
audit_logs
```

Utilizar UUIDs.

Criar:

* PK;
* FK;
* índices;
* constraints;
* unique constraints;
* check constraints;
* timestamps.

---

# 35. RLS

Implementar RLS em todas as tabelas que contenham dados privados.

Exemplos:

Cliente:

```text
SELECT apenas seus próprios pedidos.
```

Entregador:

```text
SELECT apenas suas próprias entregas.
```

Administrador:

```text
acesso administrativo completo.
```

Nunca confiar exclusivamente no frontend.

---

# 36. Auditoria

Registrar ações importantes:

* Criação de pedido;
* Alteração de status;
* Alteração de pagamento;
* Confirmação de pagamento;
* Cancelamento;
* Alteração de produto;
* Alteração de preço;
* Alteração de pontos;
* Alteração de entrega.

Registrar:

* usuário;
* ação;
* entidade;
* ID;
* data/hora;
* informações relevantes.

---

# 37. Notificações

Preparar estrutura para:

* Pedido recebido;
* Pagamento confirmado;
* Pedido em preparação;
* Pedido pronto;
* Saiu para entrega;
* Pedido entregue;
* Solicitação de avaliação.

Inicialmente pode utilizar notificações internas e estrutura preparada para e-mail/WhatsApp futuro.

---

# 38. Estados e regras importantes

O sistema deve impedir situações inconsistentes.

Exemplos:

* Não permitir avaliar pedido não entregue;
* Não permitir avaliar produto que o cliente não comprou;
* Não permitir marcar pagamento como pago sem permissão;
* Não permitir entregador visualizar entrega de outro entregador;
* Não permitir finalizar pedido sem endereço quando entrega for selecionada;
* Não permitir pagamento na entrega se o produto/pedido exigir pagamento antecipado;
* Não permitir pedido para data indisponível;
* Não permitir quantidade acima do estoque quando estoque estiver habilitado;
* Não permitir CPF duplicado;
* Não permitir cadastro sem CPF;
* Não permitir cadastro sem telefone/celular.

---

# 39. Segurança

Faça uma revisão de segurança antes de finalizar.

Verificar:

* RLS;
* autenticação;
* autorização;
* exposição de dados;
* secrets;
* variáveis de ambiente;
* APIs;
* webhooks;
* validação de entrada;
* upload de imagens;
* permissões de Storage;
* acesso administrativo;
* acesso de entregadores;
* CPF;
* telefone;
* endereços;
* logs.

Não deixar chaves privadas no frontend.

Nunca utilizar:

```text
SUPABASE_SERVICE_ROLE_KEY
```

ou outras secrets diretamente no React.

---

# 40. Testes

Criar testes para as regras críticas.

No mínimo:

### Autenticação

* cadastro;
* CPF obrigatório;
* CPF inválido;
* CPF duplicado;
* telefone obrigatório;
* login;
* recuperação de senha.

### Pedido

* carrinho;
* checkout;
* cálculo;
* criação;
* cancelamento;
* status.

### Pagamento

* PIX;
* cartão;
* pagamento na entrega;
* confirmação.

### Entrega

* atribuição;
* acesso do entregador;
* finalização;
* terceiros.

### Fidelidade

* geração de pontos;
* resgate;
* histórico.

### Avaliação

* cliente elegível;
* pedido entregue;
* bloqueio de avaliação duplicada.

---

# 41. Dados iniciais / Seed

Criar seed inicial contendo:

Categorias:

```text
Brigadeiros
Docinhos
Copos da Felicidade
Bolos
Tortas
Kits
Festas
Presentes
```

Criar alguns produtos fictícios apenas para demonstração.

Identificar claramente que são dados de exemplo.

---

# 42. Arquitetura de código

Organizar o projeto de forma modular.

Evitar:

* componentes gigantes;
* regras de negócio espalhadas;
* queries SQL diretamente em componentes;
* duplicação;
* secrets no frontend.

Separar:

```text
components
pages
layouts
hooks
services
repositories
types
utils
lib
features
```

Organizar funcionalidades por domínio quando fizer sentido.

---

# 43. UX

Criar estados para:

* loading;
* empty state;
* erro;
* sucesso;
* confirmação;
* processamento.

Exibir mensagens claras em português brasileiro.

Exemplo:

> Seu pedido foi recebido com sucesso! ❤️

Evitar mensagens técnicas para o usuário final.

---

# 44. Acessibilidade

Implementar:

* labels;
* contraste adequado;
* navegação por teclado;
* aria-label quando necessário;
* foco visível;
* textos alternativos nas imagens;
* botões acessíveis.

---

# 45. Entrega final

Não entregar apenas telas estáticas.

Entregar a aplicação funcional.

Deve existir:

* frontend;
* banco;
* autenticação;
* autorização;
* RLS;
* CRUDs;
* checkout;
* pedidos;
* pagamentos;
* entregas;
* entregadores;
* fidelidade;
* avaliações;
* administração;
* testes;
* documentação.

---

# 46. Documentação

Criar README contendo:

* requisitos;
* instalação;
* configuração;
* variáveis de ambiente;
* criação do projeto Supabase;
* execução local;
* migrations;
* seed;
* configuração do Storage;
* configuração de autenticação;
* configuração do PIX;
* configuração do Mercado Pago;
* configuração de webhooks;
* build;
* deploy no Cloudflare Pages.

Criar também:

`.env.example`

Nunca incluir credenciais reais.

---

# 47. Deploy

Preparar o projeto para:

```text
GitHub
   ↓
Cloudflare Pages
   ↓
React/Vite
```

Configurar build:

```text
npm run build
```

Preparar SPA fallback para que rotas como:

```text
/login
/produtos
/carrinho
/checkout
/minha-conta
/admin
/entregador
```

funcionem corretamente no Cloudflare Pages.

---

# 48. Domínio

Preparar a aplicação para futuramente utilizar:

```text
www.viamordoces.com.br
```

Mas não exigir domínio próprio para funcionamento inicial.

---

# 49. Critério de aceite

Considere a aplicação concluída somente quando for possível executar este fluxo completo:

```text
Cliente acessa o site
        ↓
Cria conta
        ↓
Informa obrigatoriamente
CPF + telefone/celular
        ↓
Confirma e-mail
        ↓
Escolhe produto
        ↓
Adiciona ao carrinho
        ↓
Escolhe endereço
        ↓
Escolhe data/horário
        ↓
Escolhe forma de entrega
        ↓
Escolhe PIX
        ↓
Realiza pagamento
        ↓
Pedido fica aguardando confirmação
        ↓
Administrador confirma pagamento
        ↓
Pedido entra em produção
        ↓
Pedido fica pronto
        ↓
Administrador atribui entregador
        ↓
Entregador visualiza pedido
        ↓
Entregador inicia entrega
        ↓
Cliente recebe
        ↓
Entregador marca entrega realizada
        ↓
Pedido = ENTREGUE
        ↓
Cliente recebe opção de avaliação
        ↓
Cliente avalia
        ↓
Cliente recebe pontos
        ↓
Cliente utiliza pontos em uma
próxima compra
```

Também testar:

```text
Cliente
  ↓
Escolhe cartão
  ↓
Mercado Pago
  ↓
Webhook
  ↓
Pagamento confirmado
```

E:

```text
Cliente
  ↓
Pagamento na entrega
  ↓
Pedido confirmado
  ↓
Entregador realiza entrega
  ↓
Pagamento recebido
  ↓
Administrador confirma pagamento
```

E:

```text
Pedido
  ↓
Entrega por iFood/terceiro
  ↓
Proprietário registra serviço
  ↓
Entrega marcada como realizada
```

---

# 50. Importante

Não simplifique os requisitos acima para criar apenas um mockup.

Primeiro analise a arquitetura.

Depois:

1. Crie o banco;
2. Crie as migrations;
3. Crie as políticas RLS;
4. Crie autenticação;
5. Crie backend/functions necessárias;
6. Crie frontend;
7. Crie regras de negócio;
8. Crie testes;
9. Execute testes;
10. Corrija erros;
11. Faça revisão de segurança;
12. Prepare deploy.

Sempre priorize segurança, consistência dos dados e manutenção futura.

A aplicação deve ser escrita em **português brasileiro** para os textos exibidos ao usuário.

Nome oficial da aplicação:

# Vi amor doces ❤️

Instagram oficial:

https://www.instagram.com/viamordoces
