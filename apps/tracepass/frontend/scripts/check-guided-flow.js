(() => {
  const wait = () => new Promise((resolve) => setTimeout(resolve, 55));
  const find = (selector) => document.querySelector(selector);
  function expect(condition, message) {
    if (!condition) throw new Error(message);
  }
  async function until(predicate, message) {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      if (predicate()) return;
      await wait();
    }
    throw new Error(message);
  }
  function click(text) {
    const button = [...document.querySelectorAll("button")].find((node) =>
      node.textContent.trim() === text && node.getClientRects().length);
    expect(button, "Botão indisponível: " + text);
    button.click();
  }
  async function verify() {
    if (!location.hash) {
      await until(() => find(".ent-primary")?.getAttribute("href") === "#demonstracao", "Entrada sem login");
      return;
    }
    await until(() => find(".movement-detail h1")?.textContent === "Acompanhe uma remessa", "Abertura da demonstração guiada");
    expect(find(".movement-route-progress")?.textContent.includes("1/3"), "Progresso inicial");
    const form = find(".movement-introduction form");
    expect(form?.textContent.includes("Confirmar passagem por São José"), "Próxima ação identificada");
    form.requestSubmit();
    await until(() => find(".movement-demo-success")?.textContent.includes("2 de 3 pontos confirmados"), "Confirmação avança o progresso");
    expect(find(".movement-route-progress")?.textContent.includes("2/3"), "Progresso atualizado no mapa");
    click("Ver evento no histórico");
    await until(() => find(".movement-history li")?.textContent.includes("Registrar transferência · São José"), "Evento persistido na sessão");
    expect(document.activeElement === find("#movement-tab-history"), "Foco conduz ao histórico");
    click("Ver passaporte da sessão");
    await until(() => find(".shipping-code h3")?.textContent === "SC-ENV-002", "Passaporte da mesma remessa");
    expect(find(".shipping-progress")?.textContent.includes("2/3"), "Passaporte reflete o registro");
    expect(find(".shipping-qr")?.textContent.includes("sessão de teste"), "Sessão não oferece QR público");
    const mobileMenu = find(".ops-mobile-menu");
    if (mobileMenu?.getClientRects().length) {
      expect(mobileMenu.getAttribute("aria-expanded") === "false", "Menu móvel inicia recolhido");
      mobileMenu.click();
      await until(() => mobileMenu.getAttribute("aria-expanded") === "true", "Menu móvel abre");
    }
    click("Movimentações");
    await until(() => !!find(".movement-card-open"), "Navegação para o painel");
    click("Descartar teste e recarregar");
    await until(() => find(".ops-notice")?.textContent.includes("reiniciada"), "Reinício da sessão");
    find('[aria-label="Abrir movimentação SC-ENV-002"]').click();
    await until(() => find(".movement-route-progress")?.textContent.includes("1/3"), "Reinício recupera o progresso original");
    click("Editar envio e trajetória");
    await until(() => !!find(".ops-form .ops-danger"), "Opção de apagar no formulário");
    click("Apagar registro");
    await until(() => !!find(".ops-archive-confirm"), "Confirmação de arquivamento");
    click("Manter registro");
    await until(() => !find(".ops-archive-confirm"), "Cancelamento mantém a remessa");
    click("Apagar registro");
    await until(() => !!find(".ops-archive-confirm"), "Reabertura da confirmação");
    click("Confirmar arquivamento");
    await until(() => !find('[aria-label="Abrir movimentação SC-ENV-002"]') && !!find(".movement-card-open"),
      "Remessa arquivada sai da lista sem apagar o restante");
  }
  void verify().then(
    () => { document.documentElement.dataset.guidedCheck = "pass"; },
    (error) => { document.documentElement.dataset.guidedCheck = "fail: " + error.message; },
  );
})();
