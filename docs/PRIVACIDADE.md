# Privacidade e dados locais

## Comportamento da versão atual

- Word, PDFs e imagens são processados no navegador.
- Casos, anexos, modelos e configurações ficam no IndexedDB do endereço utilizado.
- A preferência de tema e a migração do rascunho anterior usam armazenamento local.
- O service worker armazena apenas arquivos da aplicação.
- O servidor estático escuta em `127.0.0.1` e não oferece endpoints para receber documentos.
- Os dados não são criptografados pela aplicação. Pessoas com acesso ao mesmo perfil do navegador podem ter acesso aos registros.

Um repositório público contém o código, não os casos preenchidos no navegador. Ainda assim, nunca adicione documentos, backups, capturas com dados reais ou credenciais ao projeto.

## Backups e exclusão

O JSON exportado inclui anexos e pode conter dados pessoais. Guarde-o em uma pasta adequada, fora do repositório. A importação deve ser feita apenas com arquivos de origem conhecida.

Limpar dados do navegador pode remover os casos. O botão de exclusão do aplicativo remove seus registros locais, mas não apaga downloads ou cópias já guardadas em outras pastas.

## Integração com ChatGPT planejada

A integração ainda não está implementada. O plano possui dois provedores: preparação para copiar e colar e conexão opcional com a API da OpenAI.

Antes de disponibilizar esses recursos, será necessário:

1. Mantê-los desligados por padrão, com aviso e confirmação do texto enviado.
2. Mascarar dados pessoais e restaurá-los apenas no navegador.
3. Enviar somente o relato mascarado, nunca imagens, PDFs ou comprovantes.
4. Conferir a preservação de datas, horários e números antes de aceitar uma sugestão.
5. Manter a chave exclusivamente no ambiente do servidor local, fora do front-end e do Git.
6. Tratar custos, limites e falhas sem interromper as funções locais.

**Um texto enviado ao ChatGPT ou à API sai do computador**, mesmo depois de mascarado. O mascaramento reduz exposição, mas não deve ser tratado como garantia de anonimização completa.

O `.env.example` apenas reserva os nomes das configurações futuras e contém valores vazios. A versão atual não lê essas variáveis nem faz chamadas à OpenAI.
