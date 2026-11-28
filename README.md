# Rotina RH

Ferramenta web para preparar documentos de ocorrência de ponto e organizar PDFs de departamento pessoal.

**[Abrir o site](https://asapx380.github.io/rotina-rh/)** · [Código no GitHub](https://github.com/Asapx380/rotina-rh)

O projeto surgiu de uma necessidade da rotina da minha noiva: reunir relatos e evidências, seguir os modelos da empresa e separar documentos que chegam no mesmo arquivo. A ideia é facilitar esse trabalho sem tirar da profissional de RH a revisão dos fatos e dos documentos.

A versão atual funciona no navegador, com armazenamento local. A integração com ChatGPT está planejada e ainda não faz parte das funcionalidades disponíveis.

## O que já está disponível

- **Documentos Word:** preenchimento guiado, vários colaboradores ou ocorrências, evidências com legenda e exportação em DOCX ou ZIP com anexos.
- **Modelos e empresa:** perfil com cabeçalho, rodapé, logo e assinatura, além de importação e gerenciamento de modelos DOCX preparados com campos.
- **Organização de PDFs:** seleção de páginas, combinação de fontes, ordem, rotação, remoção e prévia dos nomes de saída.
- **Casos locais:** salvamento automático, busca por colaborador, matrícula ou data e backup em JSON com anexos.
- **Revisão por regras:** verificação de campos, datas e horários, com sugestões locais para abreviações e comparação do texto.
- **Interface:** temas claro e escuro, layout responsivo e preparação dos arquivos da aplicação para uso offline.

## Executar localmente

Use **Node.js 24 ou superior**. Não é necessário instalar pacotes: as bibliotecas usadas pelo navegador estão incluídas em `vendor/`.

```sh
git clone https://github.com/Asapx380/rotina-rh.git
cd rotina-rh
node scripts/serve.mjs
```

Abra [http://127.0.0.1:4173](http://127.0.0.1:4173).

No VS Code, também é possível abrir `index.html` com **Live Server** ou usar a configuração **Rotina RH — iniciar aplicação** com **F5**. Essa configuração usa a porta 4180.

O projeto precisa ser servido por HTTP; abrir o HTML diretamente por duplo clique não carrega corretamente os módulos e o worker de PDF. O servidor Node.js desta versão apenas entrega arquivos estáticos em `127.0.0.1`.

## Experimentar

Em **Nova ocorrência**, clique em **Preencher exemplo** e percorra as etapas de dados, relato, evidências, revisão e exportação.

Em **Separar PDF**, clique em **Carregar exemplo**. Ele contém seis páginas e uma separação inicial de holerite, banco de horas e justificativa.

Uma seleção pode ser escrita assim:

```text
Holerite: 1-2
Banco de Horas: 3-4
Justificativa: 5-6
```

Para combinar fontes:

```text
Holerites: A:1; B:1
Banco de Horas: A:2-3; B:2-3
```

Os exemplos são fictícios. O [guia de uso](docs/USO.md) explica os campos dos modelos, os ajustes de páginas, os padrões de nome e os backups.

## Estrutura do projeto

```text
index.html              Estrutura das telas
style.css               Tema e layout responsivo
script.js               Inicialização dos módulos
js/
  components/           Navegação, ícones e prévia do documento
  features/             Fluxos de casos, Word, PDF e configurações
  services/             Regras, documentos e persistência
  data/                 Tipos de documento e exemplos fictícios
  utils/                Funções compartilhadas
scripts/                Servidor local, verificações e build
tests/                  Testes automatizados
vendor/                 Bibliotecas de terceiros
docs/                   Guias e decisões do projeto
```

A interface usa HTML, CSS e módulos JavaScript nativos. As regras de documentos e páginas ficam separadas dos formulários para permitir testes sem abrir o navegador.

Os casos são armazenados em IndexedDB. As bibliotecas pesadas são carregadas sob demanda, e o cache offline é limitado aos recursos da aplicação. Mais detalhes estão na [arquitetura](docs/ARQUITETURA.md) e na [relação de dependências](DEPENDENCIES.md).

## Verificações e testes

```sh
node scripts/check.mjs
node --test tests/*.test.mjs
node scripts/build.mjs
```

O GitHub Actions executa essas verificações em pushes para `main` e em pull requests.

O workflow **Publicar site** valida o projeto e publica somente o conteúdo de `dist/` no GitHub Pages a cada push na `main`. Configurações locais, testes e documentos de trabalho não são incluídos na hospedagem.

Os testes cobrem seleção e edição de páginas, geração de Word, preenchimento de modelos, anexos, backup, autosave, regras de revisão, escape do conteúdo da prévia e contraste das cores dos temas. A conferência visual no Microsoft Word continua necessária.

## Privacidade

Os documentos são processados no navegador. Casos, anexos e modelos ficam no perfil local do navegador, associados ao endereço utilizado. Não há envio desses dados a um serviço externo nesta versão.

O armazenamento não é criptografado pela aplicação. Faça backups e tenha cuidado ao usar computadores compartilhados. Mudar de porta, navegador ou computador abre outro espaço de dados.

Nunca envie documentos de colaboradores, backups ou credenciais ao repositório. A pasta de rascunho `rotina-rh/`, os arquivos gerados e as configurações locais estão no `.gitignore`.

A integração futura com ChatGPT exigirá consentimento, mascaramento do relato e revisão antes de aplicar sugestões. **Qualquer texto enviado ao ChatGPT ou à API sai do computador.** As regras previstas estão em [Privacidade](docs/PRIVACIDADE.md).

## Limitações e próximos passos

- A prévia do Word mostra o conteúdo, não sua paginação final. Os modelos reais ainda precisam ser adaptados e conferidos.
- PDFs anexados a um caso são relacionados no Word e incluídos no ZIP; não são incorporados como páginas do DOCX.
- OCR, ditado e interpretação de comandos livres ainda não estão disponíveis.
- A integração com OpenAI ainda não foi implementada. O `.env.example` apenas reserva configurações futuras.
- O modo offline depende da preparação concluída no mesmo endereço e ainda precisa de uma verificação completa com a rede indisponível.

O [roadmap](docs/ROADMAP.md) registra as próximas entregas e validações.

## Contribuir

Veja as orientações em [CONTRIBUTING.md](CONTRIBUTING.md). Use apenas dados fictícios em exemplos, testes e capturas.

## Licença

O código do projeto está sob a [licença MIT](LICENSE). As bibliotecas de `vendor/` mantêm suas próprias licenças, reunidas em `vendor/THIRD-PARTY-NOTICES.txt`.
