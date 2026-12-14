/* ==========================
   UTILITÁRIOS
========================== */
function lerLista(chave) {
    try {
        const lista = JSON.parse(localStorage.getItem(chave));
        return Array.isArray(lista) ? lista : [];
    } catch (erro) {
        return [];
    }
}

function guardarLista(chave, lista) {
    localStorage.setItem(chave, JSON.stringify(lista));
}

function novoId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// Dá um id aos movimentos antigos que ainda não têm
function garantirIds(chave) {
    const lista = lerLista(chave);
    let mudou = false;
    lista.forEach(function (item) {
        if (!item.id) { item.id = novoId(); mudou = true; }
    });
    if (mudou) guardarLista(chave, lista);
    return lista;
}

function formatarKz(valor) {
    return Number(valor).toLocaleString("pt-AO") + " Kz";
}

function formatarData(iso) {
    if (!iso) return "";
    const partes = iso.split("-");
    return partes[2] + "/" + partes[1] + "/" + partes[0];
}

function hojeISO() {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function somar(lista) {
    return lista.reduce(function (total, item) { return total + Number(item.valor || 0); }, 0);
}

function mostrarMensagem(elemento, texto, erro) {
    if (!elemento) return;
    elemento.textContent = texto;
    elemento.className = "mensagem " + (erro ? "erro" : "ok");
}

function criar(tag, classe, texto) {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto !== undefined) el.textContent = texto;
    return el;
}

/* ==========================
   SESSÃO E NAVEGAÇÃO
========================== */
const sessao = (function () {
    try { return JSON.parse(localStorage.getItem("sessao")); } catch (e) { return null; }
})();

if (document.body.dataset.protegida === "true" && !sessao) {
    window.location.replace("index.html");
}

document.querySelectorAll("[data-destino]").forEach(function (botao) {
    botao.addEventListener("click", function () {
        window.location.href = botao.dataset.destino;
    });
});

const btnSair = document.getElementById("btnSair");
if (btnSair) {
    btnSair.addEventListener("click", function () {
        localStorage.removeItem("sessao");
        window.location.href = "index.html";
    });
}

/* ==========================
   LOGIN
========================== */
const loginForm = document.getElementById("loginForm");

if (loginForm) {
    if (sessao) window.location.replace("dashboard.html");

    loginForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const email = document.getElementById("email").value.trim();
        const senha = document.getElementById("senha").value;
        const mensagem = document.getElementById("mensagem");

        let erro = "";
        if (senha.length < 8) erro = "A senha deve ter pelo menos 8 caracteres.";
        else if (!/[A-Z]/.test(senha)) erro = "A senha deve ter uma letra maiúscula.";
        else if (!/[0-9]/.test(senha)) erro = "Adicione um número à senha.";
        else if (!/[^A-Za-z0-9\s]/.test(senha)) erro = "Adicione um símbolo à senha.";

        if (erro) {
            mostrarMensagem(mensagem, erro, true);
            return;
        }

        localStorage.setItem("sessao", JSON.stringify({ email: email, entrouEm: hojeISO() }));
        window.location.href = "dashboard.html";
    });
}

/* ==========================
   ENTRADAS E DESPESAS
========================== */
function ligarFormulario(cfg) {
    const form = document.getElementById(cfg.form);
    if (!form) return;

    const inputData = document.getElementById(cfg.data);
    inputData.value = hojeISO();

    form.addEventListener("submit", function (event) {
        event.preventDefault();

        const valor = Number(document.getElementById(cfg.valor).value);
        const texto = document.getElementById(cfg.texto).value.trim();
        const data = inputData.value;
        const msg = document.getElementById(cfg.msg);

        if (!(valor > 0) || !texto || !data) {
            mostrarMensagem(msg, "Preencha todos os campos com valores válidos.", true);
            return;
        }

        const lista = garantirIds(cfg.chave);
        const movimento = { id: novoId(), valor: valor, data: data };
        movimento[cfg.campoTexto] = texto;
        lista.push(movimento);
        guardarLista(cfg.chave, lista);

        mostrarMensagem(msg, cfg.ok, false);
        form.reset();
        inputData.value = hojeISO();
    });
}

ligarFormulario({
    form: "entradaForm", chave: "entradas", valor: "valorEntrada", texto: "origem",
    campoTexto: "origem", data: "dataEntrada", msg: "mensagemEntrada",
    ok: "Entrada guardada com sucesso!"
});

ligarFormulario({
    form: "despesaForm", chave: "despesas", valor: "valorDespesa", texto: "descricaoDespesa",
    campoTexto: "descricao", data: "dataDespesa", msg: "mensagemDespesa",
    ok: "Despesa registada com sucesso!"
});

/* ==========================
   METAS
========================== */
const TIPOS_META = {
    receita:  { nome: "Meta de receita",     periodo: true,  ajuda: "Quanto quer receber em entradas." },
    poupanca: { nome: "Meta de poupança",    periodo: false, ajuda: "Saldo que quer ter (entradas menos despesas)." },
    limite:   { nome: "Limite de despesas",  periodo: true,  ajuda: "O máximo que aceita gastar. Avisa quando chegar perto." },
    outro:    { nome: "Outra meta",          periodo: false, ajuda: "Por exemplo, comprar algo ou fazer uma viagem. Vai juntando valores à mão." }
};

function noPeriodo(item, meta) {
    return meta.periodo !== "mes" || (item.data || "").slice(0, 7) === hojeISO().slice(0, 7);
}

function calcularMeta(meta) {
    const entradas = lerLista("entradas");
    const despesas = lerLista("despesas");
    let atual = 0;

    if (meta.tipo === "receita") {
        atual = somar(entradas.filter(function (i) { return noPeriodo(i, meta); }));
    } else if (meta.tipo === "limite") {
        atual = somar(despesas.filter(function (i) { return noPeriodo(i, meta); }));
    } else if (meta.tipo === "poupanca") {
        atual = somar(entradas) - somar(despesas);
    } else {
        atual = Number(meta.atual || 0);
    }

    const percentagem = meta.valor > 0 ? (atual / meta.valor) * 100 : 0;
    let estado = "ok";
    let aviso = "";

    if (meta.tipo === "limite") {
        if (percentagem > 100) { estado = "excedido"; aviso = "Limite ultrapassado em " + formatarKz(atual - meta.valor) + "."; }
        else if (percentagem >= 80) { estado = "alerta"; aviso = "Já gastou mais de 80% do limite."; }
    } else if (percentagem >= 100) {
        estado = "concluida";
        aviso = "Meta alcançada!";
    }

    if (meta.prazo && estado !== "concluida") {
        const dias = Math.ceil((new Date(meta.prazo + "T00:00:00") - new Date(hojeISO() + "T00:00:00")) / 86400000);
        if (meta.tipo !== "limite" && dias < 0) aviso = "O prazo terminou em " + formatarData(meta.prazo) + ".";
        else if (!aviso && dias >= 0) aviso = dias === 0 ? "O prazo termina hoje." : "Faltam " + dias + " dias (até " + formatarData(meta.prazo) + ").";
    }

    return { atual: atual, percentagem: percentagem, estado: estado, aviso: aviso };
}

function criarCartaoMeta(meta, comAcoes) {
    const r = calcularMeta(meta);
    const cartao = criar("div", "meta-item estado-" + r.estado);

    const topo = criar("div", "meta-topo");
    topo.append(criar("strong", "", meta.nome), criar("span", "etiqueta", TIPOS_META[meta.tipo].nome));

    const barra = criar("div", "barra");
    const preenchida = criar("div", "barra-preenchida");
    preenchida.style.width = Math.max(0, Math.min(100, r.percentagem)) + "%";
    barra.append(preenchida);

    cartao.append(
        topo, barra,
        criar("p", "meta-texto", formatarKz(r.atual) + " de " + formatarKz(meta.valor) + " (" + Math.round(r.percentagem) + "%)")
    );
    if (r.aviso) cartao.append(criar("p", "meta-aviso", r.aviso));

    if (comAcoes) {
        const acoes = criar("div", "meta-acoes");

        if (meta.tipo === "outro") {
            const campo = criar("input");
            campo.type = "number";
            campo.min = "1";
            campo.placeholder = "Valor a juntar (Kz)";
            campo.setAttribute("aria-label", "Valor a juntar à meta " + meta.nome);
            const juntar = criar("button", "", "Adicionar");
            juntar.type = "button";
            juntar.addEventListener("click", function () {
                const valor = Number(campo.value);
                if (!(valor > 0)) return;
                const metas = lerLista("metas");
                const alvo = metas.find(function (m) { return m.id === meta.id; });
                if (alvo) {
                    alvo.atual = Number(alvo.atual || 0) + valor;
                    guardarLista("metas", metas);
                    desenharMetas();
                }
            });
            acoes.append(campo, juntar);
        }

        const apagar = criar("button", "btn-apagar", "Apagar meta");
        apagar.type = "button";
        apagar.addEventListener("click", function () {
            if (!confirm("Apagar a meta \"" + meta.nome + "\"?")) return;
            guardarLista("metas", lerLista("metas").filter(function (m) { return m.id !== meta.id; }));
            desenharMetas();
        });
        acoes.append(apagar);
        cartao.append(acoes);
    }
    return cartao;
}

function preencherMetas(container, metas, comAcoes, vazio) {
    container.replaceChildren();
    if (!metas.length) {
        container.append(criar("p", "vazio", vazio));
        return;
    }
    metas.forEach(function (meta) { container.append(criarCartaoMeta(meta, comAcoes)); });
}

function desenharMetas() {
    const completa = document.getElementById("listaMetas");
    const resumo = document.getElementById("metasResumo");
    const metas = lerLista("metas").filter(function (m) { return TIPOS_META[m.tipo]; });

    if (completa) preencherMetas(completa, metas, true, "Ainda não definiu nenhuma meta.");
    if (resumo) preencherMetas(resumo, metas.slice(0, 3), false, "Ainda não definiu metas. Use \"Gerir metas\" para criar a primeira.");
}

const metaForm = document.getElementById("metaForm");

if (metaForm) {
    const tipoMeta = document.getElementById("tipoMeta");
    const campoPeriodo = document.getElementById("campoPeriodo");

    function atualizarCamposMeta() {
        const tipo = TIPOS_META[tipoMeta.value];
        campoPeriodo.hidden = !tipo.periodo;
        document.getElementById("ajudaMeta").textContent = tipo.ajuda;
    }
    tipoMeta.addEventListener("change", atualizarCamposMeta);
    atualizarCamposMeta();

    metaForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const nome = document.getElementById("nomeMeta").value.trim();
        const valor = Number(document.getElementById("valorMeta").value);
        const msg = document.getElementById("mensagemMeta");

        if (!nome || !(valor > 0)) {
            mostrarMensagem(msg, "Indique o nome e um valor maior que zero.", true);
            return;
        }

        const metas = lerLista("metas");
        metas.push({
            id: novoId(),
            nome: nome,
            tipo: tipoMeta.value,
            valor: valor,
            periodo: TIPOS_META[tipoMeta.value].periodo ? document.getElementById("periodoMeta").value : "sempre",
            prazo: document.getElementById("prazoMeta").value,
            atual: 0
        });
        guardarLista("metas", metas);

        metaForm.reset();
        atualizarCamposMeta();
        mostrarMensagem(msg, "Meta guardada com sucesso!", false);
        desenharMetas();
    });
}

/* ==========================
   DASHBOARD
========================== */
function atualizarDashboard() {
    const elementoSaldo = document.getElementById("saldoAtual");
    if (!elementoSaldo) return;

    const totalEntradas = somar(lerLista("entradas"));
    const totalDespesas = somar(lerLista("despesas"));
    const saldo = totalEntradas - totalDespesas;

    elementoSaldo.textContent = formatarKz(saldo);
    elementoSaldo.classList.toggle("negativo", saldo < 0);
    document.getElementById("totalEntradas").textContent = formatarKz(totalEntradas);
    document.getElementById("totalDespesas").textContent = formatarKz(totalDespesas);

    if (sessao && sessao.email) {
        const nome = sessao.email.split("@")[0];
        document.getElementById("boasVindas").textContent = "Seja bem-vindo, " + nome + ".";
    }
}

/* ==========================
   HISTÓRICO
========================== */
function desenharLista(container, chave, campoTexto, filtro, vazio, classeValor) {
    const lista = garantirIds(chave)
        .filter(function (i) { return !filtro || (i.data || "").startsWith(filtro); })
        .sort(function (a, b) { return (b.data || "").localeCompare(a.data || ""); });

    container.replaceChildren();
    if (!lista.length) {
        container.append(criar("p", "vazio", vazio));
        return somar(lista);
    }

    lista.forEach(function (item) {
        const linha = criar("div", "movimento");
        const apagar = criar("button", "btn-apagar", "Apagar");
        apagar.type = "button";
        apagar.addEventListener("click", function () {
            if (!confirm("Apagar este movimento?")) return;
            guardarLista(chave, lerLista(chave).filter(function (i) { return i.id !== item.id; }));
            desenharHistorico();
        });
        linha.append(
            criar("span", "", item[campoTexto]),
            criar("span", "mov-data", formatarData(item.data)),
            criar("strong", "mov-valor " + classeValor, formatarKz(item.valor)),
            apagar
        );
        container.append(linha);
    });
    return somar(lista);
}

function desenharHistorico() {
    const listaEntradas = document.getElementById("listaEntradas");
    const listaDespesas = document.getElementById("listaDespesas");
    if (!listaEntradas || !listaDespesas) return;

    const filtro = document.getElementById("filtroMes").value;
    const totalE = desenharLista(listaEntradas, "entradas", "origem", filtro, "Sem entradas para mostrar.", "positivo");
    const totalD = desenharLista(listaDespesas, "despesas", "descricao", filtro, "Sem despesas para mostrar.", "negativo");

    document.getElementById("totalListaEntradas").textContent = "Total: " + formatarKz(totalE);
    document.getElementById("totalListaDespesas").textContent = "Total: " + formatarKz(totalD);
}

const filtroMes = document.getElementById("filtroMes");
if (filtroMes) {
    filtroMes.addEventListener("change", desenharHistorico);
    document.getElementById("limparFiltro").addEventListener("click", function () {
        filtroMes.value = "";
        desenharHistorico();
    });
}

/* ==========================
   GRÁFICO MENSAL
========================== */
const NOMES_MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

function desenharGrafico() {
    const container = document.getElementById("graficoMensal");
    if (!container) return;

    const meses = [];
    const hoje = new Date();
    for (let i = 5; i >= 0; i--) {
        const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
        meses.push({
            chave: d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"),
            nome: NOMES_MESES[d.getMonth()],
            entradas: 0,
            despesas: 0
        });
    }

    function juntar(chave, campo) {
        lerLista(chave).forEach(function (item) {
            const mes = meses.find(function (m) { return m.chave === (item.data || "").slice(0, 7); });
            if (mes) mes[campo] += Number(item.valor || 0);
        });
    }
    juntar("entradas", "entradas");
    juntar("despesas", "despesas");

    container.replaceChildren();
    if (meses.every(function (m) { return !m.entradas && !m.despesas; })) {
        container.append(criar("p", "vazio", "Registe entradas e despesas para ver o gráfico."));
        return;
    }

    const NS = "http://www.w3.org/2000/svg";
    const LARGURA = 640, ALTURA = 260, BASE = 230, TOPO = 20;
    const passo = LARGURA / meses.length;
    const maximo = Math.max.apply(null, meses.map(function (m) { return Math.max(m.entradas, m.despesas); }));

    function elemento(tag, atributos, texto) {
        const el = document.createElementNS(NS, tag);
        Object.keys(atributos).forEach(function (k) { el.setAttribute(k, atributos[k]); });
        if (texto) el.textContent = texto;
        return el;
    }

    const svg = elemento("svg", {
        viewBox: "0 0 " + LARGURA + " " + ALTURA,
        role: "img",
        "aria-label": "Entradas e despesas dos últimos 6 meses"
    });
    svg.append(elemento("line", { x1: 0, y1: BASE, x2: LARGURA, y2: BASE, class: "grafico-eixo" }));

    meses.forEach(function (m, i) {
        const largura = passo * 0.28;
        [["entradas", "barra-entrada"], ["despesas", "barra-despesa"]].forEach(function (par, j) {
            const valor = m[par[0]];
            const altura = (valor / maximo) * (BASE - TOPO);
            const barra = elemento("rect", {
                x: i * passo + passo * 0.2 + j * (largura + 4),
                y: BASE - altura,
                width: largura,
                height: altura,
                rx: 3,
                class: par[1]
            });
            barra.append(elemento("title", {}, m.nome + " - " + par[0] + ": " + formatarKz(valor)));
            svg.append(barra);
        });
        svg.append(elemento("text", { x: i * passo + passo / 2, y: BASE + 20, "text-anchor": "middle", class: "grafico-mes" }, m.nome));
    });

    const legenda = criar("div", "legenda");
    legenda.append(criar("span", "leg-entrada", "Entradas"), criar("span", "leg-despesa", "Despesas"));
    container.append(svg, legenda);
}

/* ==========================
   ARRANQUE
========================== */
atualizarDashboard();
desenharMetas();
desenharHistorico();
desenharGrafico();
