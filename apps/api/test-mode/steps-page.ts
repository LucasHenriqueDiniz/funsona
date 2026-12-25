export type Step = {
  title: string;
  todo: string;
  /** In the order in which they are typed. */
  cards: string[];
  /** The page of Stripe. Without it, the person gets there by themselves. */
  url?: string;
  /** Whether the person got to the end of it. Asked over and over. */
  done: () => Promise<boolean>;
  /** What has to be true after that. Throws when it is not. */
  check?: () => Promise<void>;
  state?: "checking" | "ok" | "failed";
  error?: string;
};

/** The list that the owner follows. In Portuguese, because the owner reads it. */
export const stepsPage = (steps: Step[]) => `<!doctype html>
<html lang="pt-BR">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Teste do Premium</title>
<style>
  body { font: 18px/1.45 system-ui; max-width: 44rem; margin: 0 auto; padding: 2rem 1rem; color: #1c1917; background: #fff }
  ol { list-style: none; padding: 0 }
  li { border: 1px solid #d6d3d1; border-radius: 12px; padding: 1rem 1.25rem; margin: 1rem 0 }
  h1 { font-size: 1.6rem } h2 { font-size: 1.15rem; margin: 0 }
  p { margin: .4rem 0 .8rem }
  a, button { font: inherit; display: inline-flex; align-items: center; min-height: 44px; padding: 0 1rem; margin: 0 .5rem .5rem 0; border-radius: 10px; border: 1px solid #1c1917; background: #fff; color: inherit; text-decoration: none; cursor: pointer }
  a { background: #1c1917; color: #fff }
  :focus-visible { outline: 3px solid #2563eb; outline-offset: 2px }
  [data-state] output { font-weight: 600 }
  [data-state=ok] { background: #f0fdf4 } [data-state=failed] { background: #fef2f2 } [data-state=checking] { background: #fefce8 }
</style>
<h1>Teste do Premium</h1>
<p>Nada aqui é cobrado. Em todos: validade <b>12/34</b>, código <b>123</b>, qualquer nome. Cada página abre em outra aba. Se a Stripe oferecer salvar seus dados, recuse.</p>
<ol>
${steps
  .map(
    ({ title, todo, cards, url }, i) => `<li>
  <h2>${i + 1}. ${title}</h2>
  <p>${todo}</p>
  ${cards.map((card) => `<button type="button" data-card="${card}">Copiar ${card}</button>`).join("")}
  ${url ? `<a href="${url}" target="_blank" rel="noopener">Abrir a página</a>` : ""}
  <div><output></output></div>
</li>`
  )
  .join("\n")}
</ol>
<p>Se um deles travar, siga para o próximo. No fim, aperte aqui:</p>
<button type="button" id="end">Terminei</button>
<script>
  const says = { checking: "Conferindo…", ok: "✓ Funcionou", failed: "✗ Não funcionou como devia. Pode seguir." };
  const items = [...document.querySelectorAll("li")];
  document.addEventListener("click", async ({ target }) => {
    if (target.dataset.card) {
      await navigator.clipboard.writeText(target.dataset.card.replaceAll(" ", ""));
      target.textContent = "Copiado";
      setTimeout(() => (target.textContent = "Copiar " + target.dataset.card), 1500);
    }
    if (target.id === "end") {
      await fetch("/end", { method: "POST" });
      target.textContent = "Obrigado. Pode fechar.";
    }
  });
  setInterval(async () => {
    const states = await fetch("/state").then((answer) => answer.json()).catch(() => []);
    states.forEach(({ state }, i) => {
      if (!state) return;
      items[i].dataset.state = state;
      items[i].querySelector("output").textContent = says[state];
    });
  }, 2000);
</script>
</html>`;
