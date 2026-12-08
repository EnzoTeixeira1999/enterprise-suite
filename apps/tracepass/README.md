# TracePass

Rastreabilidade de produtos por lote, da fabricação ao recebimento. O painel registra o que aconteceu com cada remessa. O passaporte digital reúne esses registros em uma consulta que pode ser compartilhada por link ou QR Code.

[TracePass na Vercel](https://tracepass-enterprise.vercel.app) · [API interativa (Swagger)](https://tracepass-api.onrender.com/swagger-ui/index.html)

![Ilustração da jornada de uma remessa, com três pontos ligados por uma linha carmim sobre um mapa escuro](frontend/src/assets/tracepass-route-illustration.webp)

*Ilustração da página inicial. O mapa interativo da demonstração usa os locais registrados para o lote.*

## Experimente em três passos

1. Abra [a demonstração guiada](https://tracepass-enterprise.vercel.app/laboratorio?guiado=1). Ela começa em uma remessa fictícia que saiu de Florianópolis.
2. Confirme a passagem por São José. O mapa passa a mostrar dois pontos confirmados e o histórico recebe o evento.
3. Abra o **Passaporte da sessão** para conferir o mesmo registro ou escolha **Explorar painel** para consultar os demais exemplos.

A sessão é independente dos passaportes publicados. Recarregar a demonstração restaura os exemplos.

### Corrija ou arquive um registro

Use **Editar** para corrigir empresas, produtos, fornecedores, lotes ou movimentações. **Apagar** arquiva o registro e o retira da lista ativa. Em **Histórico de alterações**, abra um item para comparar os valores anteriores e posteriores ou consultar os dados preservados no arquivamento.

Arquive primeiro os lotes vinculados antes de arquivar um produto ou fornecedor. Para arquivar uma empresa, arquive seus produtos e fornecedores primeiro. O passaporte de um lote arquivado continua acessível para consulta histórica. Eventos de bloqueio e liberação ficam protegidos no histórico de segurança.

## Como os dados se conectam

~~~mermaid
flowchart LR
    E[Empresa] --> P[Produto]
    F[Fornecedor opcional] --> L[Lote de fabricação]
    P --> L
    L --> R[Remessa]
    R --> M[Movimentações e ocorrências]
    L --> D[Passaporte digital]
    M --> D
~~~

O lote de fabricação registra procedência, validade e saldo. Uma ou mais remessas podem usar esse saldo. Cada remessa registra sua trajetória e confirma as etapas em ordem. O fornecedor é opcional quando a empresa fabrica o produto.

Quando o serviço rodoviário responde, o mapa desenha o trajeto estimado pelas vias. Quando fica indisponível, as paradas continuam acessíveis e a linha pontilhada indica a sequência planejada.

## Arquitetura

~~~mermaid
flowchart LR
    U[Navegador] --> F[React + TypeScript]
    F --> A[API REST Spring Boot]
    A --> P[(PostgreSQL)]
    F --> D[Dados fictícios locais no laboratório]
    F --> M[Cartografia via Leaflet]
~~~

- **Frontend:** React, TypeScript, Vite e Leaflet.
- **Backend:** Java 21, Spring Boot, JPA e Flyway.
- **Dados e hospedagem:** PostgreSQL, Docker Compose para desenvolvimento, Vercel para o frontend e Render para a API.

| Caminho | Conteúdo |
| --- | --- |
| `frontend/` | Apresentação, painel, demonstração e passaporte |
| `backend/tracepass-api/` | API, regras de negócio e migrações |
| `compose.yaml` | PostgreSQL para desenvolvimento local |

## Execute localmente

### Somente a demonstração

Requer Node.js 22.12 ou posterior na série 22, ou Node.js 20.19 ou posterior na série 20. A partir da raiz do repositório:

~~~powershell
cd apps/tracepass/frontend
npm ci
npm run dev
~~~

Abra **http://localhost:5173/laboratorio?guiado=1** para iniciar a demonstração ou **http://localhost:5173/demo** para consultar o passaporte de amostra. Essas duas rotas podem ser usadas sem iniciar a API.

### API e banco de dados

Requer Java 21 e Docker com Compose. Em outro terminal, a partir da raiz do repositório:

~~~powershell
cd apps/tracepass
Copy-Item .env.example .env
docker compose up -d
cd backend/tracepass-api
.\mvnw.cmd spring-boot:run
~~~

O Vite encaminha as chamadas da aplicação local para a API na porta `8080`. Em instalações com autenticação administrativa habilitada, configure `TRACEPASS_ADMIN_TOKEN` no backend e informe a chave na interface. Para implantar o frontend em outro ambiente, use `VITE_API_URL` com o endereço da API. Mantenha a chave administrativa fora das variáveis `VITE_*` e dos arquivos versionados.

### Verificações

- No frontend, execute `npm run lint` e `npm run test:demo`. O teste gera o build e verifica no navegador a abertura da demonstração, a confirmação da parada, o histórico, o passaporte e a restauração da sessão.
- O teste usa Edge ou Chrome no Windows e Chrome no macOS. No Linux usa `chromium`. Defina `TRACEPASS_BROWSER` se o executável estiver em outro local.
- No backend, execute `.\mvnw.cmd test` com o ambiente de teste configurado.

## Cartografia

O mapa mundial usa o [OpenStreetMap](https://www.openstreetmap.org/copyright) conforme a [política de uso dos blocos](https://operations.osmfoundation.org/policies/tiles/). Para trocar de provedor, defina `VITE_MAP_TILE_URL` e `VITE_MAP_TILE_ATTRIBUTION` antes do build. Em caso de falha do provedor, os pontos continuam disponíveis e a cartografia de contingência cobre a Grande Florianópolis.

A base de contingência combina limites municipais do IBGE e vias derivadas de © OpenStreetMap contributors. O arquivo `grande-florianopolis-roads.json` é distribuído sob a [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).

## Autor

Enzo Teixeira Alves · [Portfólio](https://portifolio-enzo-xi.vercel.app/pt)
### Demonstração do portfólio

Entre pelo **Acesso administrativo** e abra **Demonstração do portfólio** para manter os cadastros fictícios publicados em uma base separada. O backend salva cada alteração no PostgreSQL e detecta edições concorrentes. O passaporte em destaque em `/demo` e os links públicos dos lotes publicados leem essa base. Novos visitantes recebem uma cópia para experimentar no navegador em `/laboratorio`. O histórico administrativo, documentos e contatos ficam fora dessa cópia.

A migração V9 importa o lote `ELE-SP-001` do cenário local como primeiro destaque, com os 120 volumes e sem movimentações. Em **Movimentações**, use o mapa ou **Inserir coordenadas manualmente** para registrar os pontos do trajeto.
