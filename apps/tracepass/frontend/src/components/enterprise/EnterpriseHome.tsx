import { language, languageHref, t } from "../../i18n";
import TracePassMark from "../TracePassMark";
import type { ReactNode } from "react";
import map from "./assets/mapa-portfolio.webp";
import "./enterprise-home.css";

const symbols = {
  shield: <path d="M16 3 27 8v8c0 6-5 11-11 14C10 27 5 22 5 16V8Z" />,
  chart: <path d="M4 28v-8h5v8Zm9 0V12h5v16Zm9 0V3h5v25Z" />,
  layers: <path d="m3 11 13-7 13 7-13 7Zm0 5 13 7 13-7M3 21l13 7 13-7" />,
  truck: <><path d="M2 5h18v19H2zM20 11h6l4 6v7H20M20 17h10" /><circle cx="8" cy="25" r="4" /><circle cx="25" cy="25" r="4" /></>,
  clock: <><circle cx="16" cy="16" r="13" /><path d="M16 7v9l7 4" /></>,
  pin: <><path d="M26 13c0 7-10 16-10 16S6 20 6 13a10 10 0 1 1 20 0Z" /><circle cx="16" cy="13" r="3" /></>,
  factory: <path d="M3 29V15l8-5v8l8-5v5l4-2V3h5l1 26ZM7 24h3m5 0h3m5 0h3M23 8h5" />,
  cube: <path d="m16 2 13 7v14l-13 7L3 23V9Zm-13 7 13 7 13-7M16 16v14M9 6l13 7" />,
  arrow: <path d="M5 16h22m-9-9 9 9-9 9" />,
};

function Icon({ name }: { name: keyof typeof symbols }) {
  return <svg className="ent-icon" viewBox="0 0 32 32" aria-hidden="true">{symbols[name]}</svg>;
}

function Header({ onAdmin }: { onAdmin: () => void }) {
  return <header className="ent-header">
    <div className="ent-brand"><TracePassMark /><span>TracePass</span></div>
    <div className="ent-header-actions">
      {window.location.protocol !== "file:" && <nav className="ent-languages" aria-label={t("Idioma")}>
        <a href={languageHref(window.location.href, "pt")} lang="pt-BR" hrefLang="pt-BR" aria-label="Português" aria-current={language === "pt" ? "true" : undefined}>PT</a>
        <a href={languageHref(window.location.href, "en")} lang="en-US" hrefLang="en-US" aria-label="English" aria-current={language === "en" ? "true" : undefined}>EN</a>
      </nav>}
      <button className="ent-admin" type="button" aria-haspopup="dialog" aria-controls="admin-access" onClick={onAdmin}>
        {t("Acesso administrativo")}
      </button>
    </div>
  </header>;
}

function HeroCopy({ testHref }: { testHref: string }) {
  return <div className="ent-intro">
    <p className="ent-eyebrow">{t("Central logística TracePass")}</p>
    <h1 id="enterprise-title">{t("Da origem ao destino,")}<br /> {t("com rastreabilidade")}<br /> <span className="ent-underline">{t("total.")}</span></h1>
    <p className="ent-description">{t("Gestão completa da cadeia logística, com acompanhamento de remessas e confirmação de cada etapa, da fabricação até o recebimento final.")}</p>
    <a className="ent-primary" href={languageHref(testHref)} aria-describedby="ent-test-caption">{t("Testar o TracePass ")}<Icon name="arrow" /></a>
    <p className="ent-test-caption" id="ent-test-caption">{t("Explore os envios de exemplo. Sem login.")}</p>
    <div className="ent-benefits">
      <div><Icon name="shield" /><span>{t("Rastreabilidade")}<br /> {t("de ponta a ponta")}</span></div>
      <div><Icon name="chart" /><span>{t("Visibilidade")}<br /> {t("das remessas")}</span></div>
      <div><Icon name="layers" /><span>{t("Confirmação")}<br /> {t("de etapas")}</span></div>
    </div>
  </div>;
}

function ShipmentPreview() {
  return <article className="ent-map-panel" aria-label={t("Exemplo ilustrativo de remessa, com dados fictícios")}>
    <div className="ent-map-header">
      <div className="ent-shipment"><i className="ent-pulse" aria-hidden="true" /><strong>{t("Prévia da remessa")}</strong><span className="ent-status">{t("Em trânsito")}</span></div>
      <div className="ent-progress">
        <span>{t("1 de 3 pontos")}</span>
        <div className="ent-progress-track" role="progressbar" aria-label={t("Pontos ilustrativos confirmados")} aria-valuenow={1} aria-valuemin={0} aria-valuemax={3}><i /></div>
      </div>
    </div>
    <div className="ent-map-image">
      <img src={map} width="735" height="407" alt={t("Ilustração de um trajeto com três pontos numerados.")} />
    </div>
    <div className="ent-map-details">
      <div><Icon name="truck" /><span><small>{t("Próxima parada")}</small><strong>São José</strong></span></div>
      <div><Icon name="clock" /><span><small>{t("Pontos confirmados")}</small><strong>{t("1 de 3")}</strong></span></div>
      <div><Icon name="pin" /><span><small>{t("Destino")}</small><strong>Palhoça</strong></span></div>
    </div>
  </article>;
}

const flow = [
  { icon: "factory", title: t("Origem dos produtos"), text: t("Consulte o fabricante, o lote de fabricação, a validade e o fornecedor quando houver.") },
  { icon: "truck", title: t("Envios guiados"), text: t("Planeje a remessa e acompanhe o passo a passo da separação ao recebimento.") },
  { icon: "cube", title: t("Histórico da entrega"), text: t("Veja as passagens confirmadas, as ocorrências e o destino no mapa.") },
] as const;

function OperationalFlow() {
  return <section className="ent-flow" aria-labelledby="enterprise-flow-title">
    <h2 id="enterprise-flow-title" className="ent-eyebrow">{t("Fluxo operacional da remessa")}</h2>
    <div className="ent-flow-grid">
      {flow.map((step, index) => <article key={step.title} className="ent-step">
        <div className="ent-tile"><Icon name={step.icon} /></div>
        <div><span className="ent-number" aria-hidden="true">0{index + 1}</span><h3>{step.title}</h3><p>{step.text}</p></div>
      </article>)}
    </div>
  </section>;
}

function DemoNotice() {
  return <p className="ent-demo-notice">{t("Mapa e indicadores demonstrativos. As alterações de teste duram até você sair ou recarregar.")}</p>;
}

function PortfolioCase() {
  return <section className="ent-case" aria-labelledby="ent-case-title">
    <p className="ent-eyebrow">{t("Projeto de portfólio")}</p>
    <h2 id="ent-case-title">{t("O que o TracePass resolve")}</h2>
    <p>{t("Reúne a origem do produto, o andamento da remessa e o registro de cada passagem em uma única consulta.")}</p>
    <dl>
      <div><dt>{t("Origem e envio")}</dt><dd>{t("Um lote de fabricação pode abastecer várias remessas. A quantidade de cada envio respeita o saldo disponível.")}</dd></div>
      <div><dt>{t("Jornada em ordem")}</dt><dd>{t("As etapas da saída ao recebimento avançam com confirmações e horários que ficam no histórico.")}</dd></div>
      <div><dt>{t("Consulta e edição")}</dt><dd>{t("O ambiente de teste isola as alterações. A publicação é feita pela administração.")}</dd></div>
    </dl>
  </section>;
}

export default function EnterpriseHome({ testHref, onAdmin, children }: {
  testHref: string; onAdmin: () => void; children: ReactNode;
}) {
  return <main className="trace-enterprise">
    <Header onAdmin={onAdmin} />
    {children}
    <div className="ent-content">
      <section className="ent-hero" aria-labelledby="enterprise-title">
        <HeroCopy testHref={testHref} />
        <ShipmentPreview />
      </section>
      <OperationalFlow />
      <DemoNotice />
      <PortfolioCase />
    </div>
  </main>;
}
