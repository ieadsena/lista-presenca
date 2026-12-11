/* =========================================================
   CONFIGURAÇÃO
========================================================= */

const URL_SCRIPT =
    "https://script.google.com/macros/s/AKfycbxlO4hbKNwIdYxEsa--1x0T_BNVAHAWFoVNaw3ER7Cl3990sfzSkP2IbCX7zS58Hv1QxQ/exec";

const MAX_SUGESTOES = 6;


/* =========================================================
   ELEMENTOS
========================================================= */

const formulario   = document.getElementById("formPresenca");
const nomeInput    = document.getElementById("nome");
const listaSug     = document.getElementById("sugestoes");
const campoBusca   = document.getElementById("campoBusca");
const cartao       = document.getElementById("selecionado");
const cartaoNome   = document.getElementById("selNome");
const cartaoMin    = document.getElementById("selMinisterio");
const botaoTrocar  = document.getElementById("trocar");
const botao        = document.getElementById("botao");
const textoBotao   = document.getElementById("textoBotao");
const mensagem     = document.getElementById("mensagem");

let resultados  = [];   // sugestões na tela
let ativo       = -1;   // sugestão destacada pelo teclado
let selecionado = null; // obreiro escolhido


/* =========================================================
   BUSCA (ignora acentos e maiúsculas; aceita partes do nome)
========================================================= */

function normalizar(texto) {
    return texto
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9 ]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

OBREIROS.forEach((o) => { o.busca = normalizar(o.nome); });

function buscar(texto) {
    const termos = normalizar(texto).split(" ").filter(Boolean);
    if (!termos.length) return [];

    return OBREIROS
        .filter((o) => {
            const palavras = o.busca.split(" ");
            return termos.every((t) => palavras.some((p) => p.startsWith(t)));
        })
        .sort((a, b) =>
            (b.busca.startsWith(termos[0]) - a.busca.startsWith(termos[0])) ||
            a.nome.localeCompare(b.nome, "pt-BR")
        )
        .slice(0, MAX_SUGESTOES);
}


/* =========================================================
   SUGESTÕES
========================================================= */

function mostrarSugestoes() {
    resultados = buscar(nomeInput.value);
    ativo = -1;
    listaSug.innerHTML = "";

    if (nomeInput.value.trim().length < 2) {
        fecharSugestoes();
        return;
    }

    if (!resultados.length) {
        const vazio = document.createElement("li");
        vazio.className = "sugestao-vazia";
        vazio.textContent = "Nenhum obreiro com esse nome. Confira a grafia.";
        listaSug.appendChild(vazio);
        abrirSugestoes();
        return;
    }

    resultados.forEach((o, i) => {
        const item = document.createElement("li");
        item.className = "sugestao";
        item.id = "sug-" + i;
        item.setAttribute("role", "option");

        const nome = document.createElement("span");
        nome.className = "sugestao-nome";
        nome.textContent = o.nome;

        const min = document.createElement("span");
        min.className = "sugestao-ministerio";
        min.textContent = o.ministerio;

        item.append(nome, min);

        // mousedown para não perder o foco antes do clique
        item.addEventListener("mousedown", (e) => {
            e.preventDefault();
            escolher(o);
        });

        listaSug.appendChild(item);
    });

    abrirSugestoes();
}

function abrirSugestoes() {
    listaSug.hidden = false;
    nomeInput.setAttribute("aria-expanded", "true");
}

function fecharSugestoes() {
    listaSug.hidden = true;
    nomeInput.setAttribute("aria-expanded", "false");
    nomeInput.removeAttribute("aria-activedescendant");
}

function destacar(indice) {
    const itens = listaSug.querySelectorAll(".sugestao");
    if (!itens.length) return;

    ativo = (indice + itens.length) % itens.length;
    itens.forEach((el, i) => el.classList.toggle("ativa", i === ativo));
    nomeInput.setAttribute("aria-activedescendant", "sug-" + ativo);
    itens[ativo].scrollIntoView({ block: "nearest" });
}


/* =========================================================
   ESCOLHER / TROCAR OBREIRO
========================================================= */

function escolher(obreiro) {
    selecionado = obreiro;

    cartaoNome.textContent = obreiro.nome;
    cartaoMin.textContent  = obreiro.ministerio;

    fecharSugestoes();
    campoBusca.hidden = true;
    cartao.hidden = false;

    botao.disabled = false;
    limparMensagem();
    botao.focus();
}

function trocar() {
    selecionado = null;
    cartao.hidden = true;
    campoBusca.hidden = false;
    botao.disabled = true;
    nomeInput.value = "";
    nomeInput.focus();
}

nomeInput.addEventListener("input", () => {
    limparMensagem();
    mostrarSugestoes();
});

nomeInput.addEventListener("keydown", (e) => {
    if (listaSug.hidden) return;

    if (e.key === "ArrowDown") { e.preventDefault(); destacar(ativo + 1); }
    if (e.key === "ArrowUp")   { e.preventDefault(); destacar(ativo - 1); }
    if (e.key === "Escape")    { fecharSugestoes(); }

    if (e.key === "Enter") {
        e.preventDefault();
        const alvo = resultados[ativo >= 0 ? ativo : 0];
        if (alvo) escolher(alvo);
    }
});

nomeInput.addEventListener("blur", () => setTimeout(fecharSugestoes, 100));

botaoTrocar.addEventListener("click", trocar);


/* =========================================================
   ENVIO DA PRESENÇA
========================================================= */

formulario.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!selecionado) {
        mostrarMensagem("Digite seu nome e escolha-o na lista.", "erro");
        nomeInput.focus();
        return;
    }

    botao.disabled = true;
    botao.classList.add("carregando");
    textoBotao.textContent = "Confirmando...";
    limparMensagem();

    try {
        await fetch(URL_SCRIPT, {
            method: "POST",
            mode: "no-cors",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify({
                codigo:     selecionado.codigo,
                nome:       selecionado.nome,
                ministerio: selecionado.ministerio
            })
        });

        mostrarMensagem(
            "✓ Presença confirmada: " + selecionado.nome,
            "sucesso"
        );

        selecionado = null;
        cartao.hidden = true;
        campoBusca.hidden = false;
        nomeInput.value = "";

    } catch (erro) {
        console.error("Erro ao registrar presença:", erro);
        mostrarMensagem(
            "Não foi possível confirmar a presença. Verifique a internet e tente de novo.",
            "erro"
        );
        botao.disabled = false;

    } finally {
        botao.classList.remove("carregando");
        textoBotao.textContent = "Confirmar presença";
        if (!selecionado) botao.disabled = true;
    }
});


/* =========================================================
   MENSAGENS
========================================================= */

function mostrarMensagem(texto, tipo) {
    mensagem.textContent = texto;
    mensagem.className = tipo;
}

function limparMensagem() {
    mensagem.textContent = "";
    mensagem.className = "";
}
