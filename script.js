'use strict';

/* ============================================================
   CONFIGURAÇÃO (mexa aqui para ajustar o jogo)
   ============================================================ */
const CONFIG = {
    // Do menor para o maior: quanto maior a bolinha, maior o valor.
    // "peso" = chance relativa de aparecer.
    tipos: [
        { valor: 5,  tamanho: 44, peso: 50 },
        { valor: 10, tamanho: 64, peso: 30 },
        { valor: 20, tamanho: 88, peso: 20 }
    ],
    duracaoMs: 5000,          // tempo de vida médio (varia ±0,5 s)
    fadeMs: 800,              // duração do efeito de sumir
    intervaloSpawnMs: 400,    // de quanto em quanto tempo tenta criar bolinhas
    limiteInicial: 3,         // bolinhas ao mesmo tempo no começo
    limiteMaximo: 100,        // teto técnico (evita travar o navegador)
    nivelMaximo: 10,          // combo vai de 1 a 10 / multiplicador de 1x a 10x
    precoInicialCombo: 500,
    precoInicialMult: 1000
};

/* ============================================================
   ESTADO DO JOGO
   ============================================================ */
const estado = {
    pontos: 0,
    combo: 1,                 // quantas bolinhas do mesmo tipo são pegas por clique
    multiplicador: 1,         // multiplica os pontos de cada bolinha
    precoCombo: CONFIG.precoInicialCombo,
    precoMult: CONFIG.precoInicialMult,
    compras: 0                // total de upgrades comprados (aumenta o limite)
};

/* ============================================================
   ELEMENTOS DA PÁGINA
   ============================================================ */
const el = {
    pontos:     document.getElementById('pontos'),
    limite:     document.getElementById('limite'),
    arena:      document.getElementById('arena'),
    comboAtual: document.getElementById('combo-atual'),
    multAtual:  document.getElementById('mult-atual'),
    btnCombo:   document.getElementById('btn-combo'),
    btnMult:    document.getElementById('btn-mult')
};

const formatar = (n) => n.toLocaleString('pt-BR');

/* ============================================================
   LIMITE DE BOLINHAS (dobra a cada compra)
   ============================================================ */
function limiteAtual() {
    return Math.min(CONFIG.limiteInicial * 2 ** estado.compras, CONFIG.limiteMaximo);
}

/* ============================================================
   ATUALIZAÇÃO DA TELA
   ============================================================ */
function atualizarBotao(botao, nivel, preco) {
    if (nivel >= CONFIG.nivelMaximo) {
        botao.textContent = 'Nível máximo';
        botao.disabled = true;
    } else {
        botao.textContent = `Comprar (${formatar(preco)} pts)`;
        botao.disabled = estado.pontos < preco;
    }
}

function atualizarTela() {
    el.pontos.textContent = formatar(estado.pontos);

    const limite = limiteAtual();
    el.limite.textContent = `Limite de bolinhas: ${limite}` +
        (limite >= CONFIG.limiteMaximo ? ' (máximo)' : '');

    el.comboAtual.textContent = estado.combo;
    el.multAtual.textContent = `${estado.multiplicador}x`;

    atualizarBotao(el.btnCombo, estado.combo, estado.precoCombo);
    atualizarBotao(el.btnMult, estado.multiplicador, estado.precoMult);
}

/* ============================================================
   BOLINHAS
   ============================================================ */
function sortearTipo() {
    const total = CONFIG.tipos.reduce((soma, t) => soma + t.peso, 0);
    let sorteio = Math.random() * total;
    for (const tipo of CONFIG.tipos) {
        sorteio -= tipo.peso;
        if (sorteio <= 0) return tipo;
    }
    return CONFIG.tipos[0];
}

function criarBolinha() {
    const tipo = sortearTipo();
    const bolinha = document.createElement('span');

    bolinha.className = `bolinha v${tipo.valor}`;
    bolinha.dataset.valor = tipo.valor;
    bolinha.textContent = `+${tipo.valor}`;
    bolinha.style.width = `${tipo.tamanho}px`;
    bolinha.style.height = `${tipo.tamanho}px`;
    bolinha.style.fontSize = `${Math.round(tipo.tamanho * 0.32)}px`;

    // Posição aleatória dentro da aba
    const maxX = Math.max(0, el.arena.clientWidth - tipo.tamanho);
    const maxY = Math.max(0, el.arena.clientHeight - tipo.tamanho);
    bolinha.style.left = `${Math.random() * maxX}px`;
    bolinha.style.top = `${Math.random() * maxY}px`;

    // Some em aproximadamente 5 segundos (entre 4,5 s e 5,5 s)
    const vida = CONFIG.duracaoMs + (Math.random() - 0.5) * 1000;
    bolinha._timerFade = setTimeout(() => bolinha.classList.add('sumindo'), vida - CONFIG.fadeMs);
    bolinha._timerRemover = setTimeout(() => bolinha.remove(), vida);

    el.arena.appendChild(bolinha);
}

function bolinhasAtivas() {
    return el.arena.querySelectorAll('.bolinha:not(.estourada)').length;
}

function gerarBolinhas() {
    if (document.hidden) return;

    const limite = limiteAtual();
    const livres = limite - bolinhasAtivas();
    if (livres <= 0) return;

    // Cria várias por vez quando o limite é grande, para a aba encher a tempo
    const porRodada = Math.ceil(limite / 10);
    const quantidade = Math.min(livres, porRodada);
    for (let i = 0; i < quantidade; i++) criarBolinha();
}

function mostrarPontosFlutuantes(bolinha, pontos) {
    const texto = document.createElement('span');
    texto.className = 'ponto-flutuante';
    texto.textContent = `+${formatar(pontos)}`;
    texto.style.left = `${bolinha.offsetLeft + bolinha.offsetWidth / 2}px`;
    texto.style.top = `${bolinha.offsetTop}px`;
    el.arena.appendChild(texto);
    setTimeout(() => texto.remove(), 700);
}

function estourar(bolinha, pontos) {
    clearTimeout(bolinha._timerFade);
    clearTimeout(bolinha._timerRemover);
    bolinha.classList.remove('sumindo');
    bolinha.classList.add('estourada');
    mostrarPontosFlutuantes(bolinha, pontos);
    setTimeout(() => bolinha.remove(), 180);
}

function coletar(bolinha) {
    const valor = Number(bolinha.dataset.valor);
    const pontosPorBolinha = valor * estado.multiplicador;
    const alvos = [bolinha];

    // Combo Multi-Clique: pega também outras bolinhas do mesmo tipo
    if (estado.combo > 1) {
        const iguais = el.arena.querySelectorAll(
            `.bolinha[data-valor="${valor}"]:not(.estourada)`
        );
        for (const outra of iguais) {
            if (alvos.length >= estado.combo) break;
            if (outra !== bolinha) alvos.push(outra);
        }
    }

    alvos.forEach((alvo) => estourar(alvo, pontosPorBolinha));
    estado.pontos += pontosPorBolinha * alvos.length;
    atualizarTela();
}

// Um único ouvinte para todas as bolinhas
el.arena.addEventListener('pointerdown', (evento) => {
    const bolinha = evento.target.closest('.bolinha');
    if (!bolinha || bolinha.classList.contains('estourada')) return;
    evento.preventDefault();
    coletar(bolinha);
});

/* ============================================================
   LOJA DE UPGRADES
   ============================================================ */
function registrarCompra() {
    estado.compras++;   // o limite de bolinhas dobra a cada compra
    atualizarTela();
}

el.btnCombo.addEventListener('click', () => {
    if (estado.combo >= CONFIG.nivelMaximo || estado.pontos < estado.precoCombo) return;
    estado.pontos -= estado.precoCombo;
    estado.precoCombo *= 2;
    estado.combo++;
    registrarCompra();
});

el.btnMult.addEventListener('click', () => {
    if (estado.multiplicador >= CONFIG.nivelMaximo || estado.pontos < estado.precoMult) return;
    estado.pontos -= estado.precoMult;
    estado.precoMult *= 2;
    estado.multiplicador++;
    registrarCompra();
});

/* ============================================================
   INÍCIO
   ============================================================ */
atualizarTela();
setInterval(gerarBolinhas, CONFIG.intervaloSpawnMs);
gerarBolinhas();
