# Arquitetura

O Rotina RH usa módulos ES nativos no navegador. O servidor Node.js apenas entrega os arquivos estáticos em `127.0.0.1`; nesta versão, ele não recebe relatos, documentos ou credenciais.

```mermaid
flowchart LR
  UI[HTML e CSS] --> Features[Fluxos em features]
  Features --> Services[Serviços e validações]
  Services --> Word[Word e PDF no navegador]
  Features --> IDB[(IndexedDB local)]
  Features --> Backup[Backup JSON local]
  SW[Service worker] --> Cache[Cache dos arquivos da aplicação]
```

| Camada | Responsabilidade |
| --- | --- |
| `script.js` | Inicialização dos módulos |
| `js/features/` | Eventos, estado dos fluxos e coordenação com a interface |
| `js/components/` | Navegação, ícones e apresentação da prévia |
| `js/services/` | Documentos, seleção de páginas, persistência, backup e revisão |
| `js/utils/` | Funções compartilhadas de DOM, arquivos e datas |
| `js/data/` | Tipos de documento e exemplos fictícios |
| `scripts/` | Servidor de desenvolvimento, verificação e build |
| `tests/` | Testes com o executor nativo do Node.js |
| `vendor/` | Bibliotecas de terceiros distribuídas localmente |

## Persistência

O banco IndexedDB `rotina-rh` possui uma coleção de registros separados em casos, modelos, configurações e predefinições. Anexos são guardados como bytes. As gravações do rascunho são serializadas para evitar que uma alteração mais antiga sobrescreva uma recente.

O endereço faz parte da identidade do armazenamento. Abrir o projeto em outra porta, navegador ou computador cria outro espaço de dados. O backup JSON é o mecanismo de transferência entre esses espaços.

## Documentos e bibliotecas

As bibliotecas pesadas são carregadas sob demanda por `services/libraries.js`. `docx` gera ou preenche documentos, `pdf-lib` manipula páginas, JSZip prepara pacotes e lê DOCX, e PDF.js renderiza miniaturas. As versões estão em [DEPENDENCIES.md](../DEPENDENCIES.md).

O cache offline pode baixar os arquivos das bibliotecas antecipadamente, mas isso não executa seus códigos antes de serem necessários no fluxo.

## Offline e distribuição

O build gera um manifesto a partir dos arquivos atuais e copia a aplicação para `dist/`. O service worker usa esse manifesto para limitar o cache aos recursos do site. Documentos, backups e requisições externas não fazem parte desse cache.

Depois de modificar arquivos da aplicação, execute o build ou gere o manifesto novamente para atualizar a preparação offline.

## Revisão de redação

A versão atual faz verificações e expansões de abreviações por regras locais. Não consulta um modelo de linguagem. Alterações aparecem como sugestões, e os fatos continuam sujeitos à revisão da pessoa responsável.
