# Contribuir com o projeto

Use Node.js 24 ou superior. A aplicação não exige instalação de pacotes; as bibliotecas usadas no navegador estão em `vendor/`.

```sh
node scripts/serve.mjs
node scripts/check.mjs
node --test tests/*.test.mjs
node scripts/build.mjs
```

## Organização

- Telas e comportamento de cada fluxo ficam em `js/features/`.
- Componentes de apresentação ficam em `js/components/`.
- Regras testáveis e operações de documentos ficam em `js/services/`.
- Exemplos fictícios ficam em `js/data/`.
- Funções compartilhadas pequenas ficam em `js/utils/`.
- `script.js` apenas inicializa os módulos.

Mantenha os módulos ES, os nomes descritivos e a formatação de `.prettierrc.json`. Comentários devem explicar decisões que não ficam claras pelo código.

## Antes de enviar uma alteração

1. Adicione ou ajuste os testes da regra modificada.
2. Execute a verificação, os testes e o build.
3. Confira o fluxo afetado no navegador, inclusive o teclado e uma largura de celular.
4. Atualize a documentação se houver mudança de comportamento.

Use somente nomes, empresas e documentos fictícios nos testes, exemplos e capturas. Não envie backups, anexos de trabalho, credenciais nem arquivos `.env`. Preserve os fatos ao alterar regras de redação: uma sugestão de estilo não pode criar uma conclusão sobre a ocorrência.

O resultado da geração de Word deve ser conferido também no Microsoft Word antes de uma mudança ser considerada pronta para uso diário.
