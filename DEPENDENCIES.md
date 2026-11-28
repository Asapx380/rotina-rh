# Bibliotecas

As bibliotecas de documentos são distribuídas em `vendor/` para permitir uso local, sem CDN. O código da aplicação fica em `js/`.

| Biblioteca | Versão | Uso | Origem |
| --- | --- | --- | --- |
| docx | 9.6.1 | Geração e preenchimento de documentos Word | [dolanmiu/docx](https://github.com/dolanmiu/docx) |
| pdf-lib | 1.17.1 | Leitura, cópia e gravação de páginas PDF | [Hopding/pdf-lib](https://github.com/Hopding/pdf-lib) |
| JSZip | 3.10.1 | Leitura de DOCX e criação dos pacotes ZIP | [Stuk/jszip](https://github.com/Stuk/jszip) |
| PDF.js | 5.6.205 | Renderização das miniaturas | [mozilla/pdf.js](https://github.com/mozilla/pdf.js) |

Os avisos de licença estão em `vendor/THIRD-PARTY-NOTICES.txt`. Esses arquivos são de terceiros e não representam código autoral deste projeto.

Ao atualizar o PDF.js, substitua o módulo e seu worker juntos, na mesma versão. Após qualquer atualização, execute os testes e confira os dois fluxos no navegador.
