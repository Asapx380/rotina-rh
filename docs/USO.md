# Guia de uso

## Criar e continuar um caso

1. Abra **Nova ocorrência** e selecione o tipo de documento.
2. Preencha empresa, responsável e as linhas de colaboradores e ocorrências.
3. Descreva os fatos e acrescente observações.
4. Anexe as evidências, ajuste as legendas e sua ordem.
5. Confira os avisos da revisão, escolha o modelo e confirme a revisão humana.
6. Baixe o Word ou o pacote com o documento e os anexos.

O rascunho é salvo automaticamente neste navegador. **Casos recentes** permite buscar por nome, matrícula, data ou título e continuar o preenchimento. **Limpar rascunho** remove o caso atual após confirmação.

Atalhos: **Ctrl+S** salva o caso aberto; **Alt+N** inicia outro caso; **Alt+P** abre o fluxo de PDFs.

Os tipos disponíveis incluem esquecimento de registro, registro a esclarecer, ausência, atestado ou abono, solicitação de ajuste, esclarecimento e minuta de advertência. Eles organizam o registro administrativo; não decidem sobre uma medida disciplinar.

## Perfil da empresa e modelos Word

Em **Empresa e dados**, configure empresa, cabeçalho, rodapé, assinatura, local, data e logo opcional. O perfil é usado nos documentos gerados pelo modelo padrão. Um DOCX importado mantém sua própria diagramação.

Em **Modelos**, baixe o exemplo com campos, personalize no Word e importe o arquivo. É possível nomear, renomear, duplicar, exportar e excluir os modelos.

| Campo | Conteúdo |
| --- | --- |
| `{{titulo}}` | Tipo de documento |
| `{{nome}}` | Colaborador ou colaboradores |
| `{{matricula}}` | Matrícula ou matrículas |
| `{{empresa}}` | Empresa |
| `{{data}}` | Datas das ocorrências |
| `{{responsavel}}` | Responsável pelo registro |
| `{{relato}}` | Relato dos fatos |
| `{{observacoes}}` | Observações e orientações |
| `{{ocorrencias}}` | Tabela de ocorrências |
| `{{evidencias}}` | Relação de arquivos, imagens e legendas |
| `{{local}}` | Local de emissão |
| `{{emissao}}` | Data de emissão |
| `{{assinatura}}` | Assinatura configurada |

`{{nome}}`, `{{relato}}` e `{{evidencias}}` são obrigatórios. Casos com várias linhas também precisam de `{{ocorrencias}}`. Deixe os campos de ocorrências e evidências sozinhos em seus parágrafos.

Imagens são incorporadas ao Word. PDFs são relacionados pelo nome e podem ser entregues junto com o documento pelo botão de download do pacote ZIP. A prévia mostra conteúdo, não a paginação final do Word.

## Separar PDFs

Adicione as fontes e escreva uma saída por linha:

```text
Holerite: 1-2
Banco de Horas: 3-4
Justificativa: 5-6
```

Para combinar fontes, use suas letras:

```text
Holerites: A:1; B:1
Banco de Horas: A:2-3; B:2-3
```

Os números se referem às páginas originais. No editor, use os botões ou arraste para mudar a ordem. Também é possível girar, remover e restaurar páginas. **Usar todas as páginas nesta ordem** monta uma saída com as páginas mantidas.

Se uma seleção incluir uma página removida, ajuste a seleção ou restaure a página. Havendo uma ordem editada, ela será aplicada às páginas selecionadas. Os arquivos de origem não são alterados.

O padrão de nome aceita `{tipo}`, `{colaborador}` e `{mes-ano}`. Confira a prévia dos nomes antes de gerar. As predefinições salvam a expressão de separação e o padrão para reutilização.

## Backup

Em **Empresa e dados**, exporte um backup JSON. Ele inclui casos, anexos, modelos, predefinições e perfil. A importação mescla registros; identificadores iguais são substituídos após confirmação.

O backup contém os dados inseridos e precisa ser guardado com o mesmo cuidado dos documentos originais. Ele não deve ser enviado ao GitHub.

O botão **Apagar todos os dados locais** remove os registros deste endereço depois da confirmação. Exporte um backup antes de usar essa opção.
