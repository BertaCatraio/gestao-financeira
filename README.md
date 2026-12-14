# Gestão Financeira

Aplicação web simples para controlar o dinheiro pessoal, em kwanzas (Kz). Feita com HTML, CSS e JavaScript, sem servidor: os dados ficam guardados no navegador (`localStorage`).

## Funcionalidades

- Login com validação da força da senha (demonstração, sem conta real)
- Registo de entradas e despesas
- Dashboard com saldo, total de entradas e despesas
- Gráfico de entradas e despesas dos últimos 6 meses
- Metas: receita, poupança, limite de despesas e metas livres, com barra de progresso e prazo
- Histórico com filtro por mês e opção de apagar movimentos

## Como usar

Abra `frontend/index.html` no navegador (ou `index.html` na raiz, que redireciona para lá).
Entre com qualquer email e uma senha com 8 ou mais caracteres, uma maiúscula, um número e um símbolo.

## Estrutura

```
frontend/
  index.html  dashboard.html  entradas.html
  despesas.html  historico.html  metas.html
  css/style.css
  js/script.js
```

## Limitações

Os dados existem apenas no navegador onde foram registados. Para os partilhar entre dispositivos seria preciso um servidor e uma base de dados.
