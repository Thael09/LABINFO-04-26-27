const SUPABASE_URL = 'https://jcytpvnxtxwoyzevjqbd.supabase.co';
const SUPABASE_KEY = 'sb_publishable_1ECa2h7Cn4EkrgNgLncGbg_GBMVD_E2';
const clienteSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Limites aproximados de Portugal Continental (sudoeste, nordeste)
const limitesPortugal = L.latLngBounds(
    [36.8, -9.6],   // canto sudoeste
    [42.2, -6.1]    // canto nordeste
);

const map = L.map('map', {
    maxBounds: limitesPortugal,        // impede de arrastar para fora
    maxBoundsViscosity: 1.0,           // 1.0 = "parede" firme, 0 = elástico
    minZoom: 7                         // impede de afastar demasiado
}).setView([39.5, -8.0], 7);           // centro de Portugal, zoom 7

// Camada de mapa do OpenStreetMap
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);


// ===== LOCAIS COM CATEGORIA =====

const locais = [
    { nome: "Restaurante Exemplo", cidade: "Aveiro", lat: 40.6405, lng: -8.6538, categoria: "alimentacao", desconto: "10% de desconto", publico: "Estudantes universitários", perfis: ["estudante"] },
    { nome: "Loja de Informática", cidade: "Aveiro", lat: 40.6430, lng: -8.6500, categoria: "tecnologia", desconto: "15% de desconto", publico: "Todas as pessoas", perfis: [] },
    { nome: "Museu Exemplo", cidade: "Aveiro", lat: 40.6380, lng: -8.6570, categoria: "cultura", desconto: "Entrada gratuita aos domingos", publico: "Séniores e professores", perfis: ["senior", "professor"] },
    { 
        nome: "CP - Comboios de Portugal", 
        cidade: "Portugal (Várias estações)", 
        pontos: [
            { nome: "Estação de Aveiro", cidade: "Aveiro", lat: 40.6434, lng: -8.6408 },
            { nome: "Estação de São Bento", cidade: "Porto", lat: 41.1456, lng: -8.6109 },
            { nome: "Estação de Campanhã", cidade: "Porto", lat: 41.1489, lng: -8.5856 },
            { nome: "Estação de Coimbra-B", cidade: "Coimbra", lat: 40.2241, lng: -8.4408 },
            { nome: "Estação do Oriente", cidade: "Lisboa", lat: 38.7678, lng: -9.0992 },
            { nome: "Estação de Santa Apolónia", cidade: "Lisboa", lat: 38.7138, lng: -9.1223 },
            { nome: "Estação de Braga", cidade: "Braga", lat: 41.5484, lng: -8.4345 },
            { nome: "Estação de Faro", cidade: "Faro", lat: 37.0185, lng: -7.9398 }
        ],
        categoria: "transportes", 
        desconto: "25% Jovens (até 25 anos) · 50% Séniores (+65)", 
        publico: "Estudantes universitários e séniores", 
        perfis: ["estudante", "senior"],
        link: "https://www.cp.pt/info/etarios"
    },
];


const nomesCategorias = {
    alimentacao: 'Alimentação', tecnologia: 'Tecnologia', cultura: 'Cultura',
    saude: 'Saúde', lazer: 'Lazer', transportes: 'Transportes', moda: 'Moda'
};
const CHAVE_FILA = 'poupa-moderacao-v1';
let filaModeracao = JSON.parse(localStorage.getItem(CHAVE_FILA) || '[]');
let parceiroAtual = null;
let contasParceiroAprovadas = JSON.parse(localStorage.getItem('poupa-parceiros-aprovados-v1') || '[]');
let descontosRemovidos = new Set(JSON.parse(localStorage.getItem('poupa-descontos-removidos-v1') || '[]'));
const guardarFila = () => localStorage.setItem(CHAVE_FILA, JSON.stringify(filaModeracao));
function adicionarPedido(tipo, titulo, detalhe, dados = {}) {
    filaModeracao.push({ id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, tipo, titulo, detalhe, estado: 'pendente', dados });
    guardarFila();
    desenharFila();
}
function desenharFila() {
    const recipiente = document.getElementById('fila-moderacao');
    if (!recipiente) return;
    recipiente.replaceChildren();
    const pendentes = filaModeracao.filter(pedido => pedido.estado === 'pendente');
    if (!pendentes.length) { recipiente.textContent = 'Não há pedidos pendentes.'; desenharDescontosAdmin(); return; }
    pendentes.forEach(pedido => {
        const cartao = document.createElement('article'); cartao.className = 'pedido-moderacao';
        const titulo = document.createElement('h3'); titulo.textContent = pedido.titulo;
        const tipo = document.createElement('span'); tipo.className = 'estado-pedido'; tipo.textContent = pedido.tipo.replaceAll('-', ' ');
        const detalhe = document.createElement('p'); detalhe.textContent = pedido.detalhe;
        cartao.append(tipo, titulo, detalhe);
        const aceitar = document.createElement('button'); aceitar.type = 'button'; aceitar.textContent = pedido.tipo === 'relato-desatualizado' ? 'Encaminhar para verificação' : 'Aprovar';
        aceitar.addEventListener('click', () => {
            pedido.estado = pedido.tipo === 'relato-desatualizado' ? 'em-verificacao' : 'aprovado';
            if (pedido.tipo === 'conta-parceiro' && pedido.dados.email) {
                contasParceiroAprovadas = [...new Set([...contasParceiroAprovadas, pedido.dados.email])];
                localStorage.setItem('poupa-parceiros-aprovados-v1', JSON.stringify(contasParceiroAprovadas));
            }
            guardarFila(); desenharFila();
        });
        const rejeitar = document.createElement('button'); rejeitar.type = 'button'; rejeitar.className = 'botao-secundario'; rejeitar.textContent = 'Rejeitar';
        rejeitar.addEventListener('click', () => { pedido.estado = 'rejeitado'; guardarFila(); desenharFila(); });
        cartao.append(aceitar, rejeitar); recipiente.append(cartao);
    });
    desenharDescontosAdmin();
}
function desenharDescontosAdmin() {
    const recipiente = document.getElementById('gestao-descontos');
    if (!recipiente) return;
    recipiente.replaceChildren();
    const publicados = [
        ...locais.map(local => ({ id: `local:${local.nome}`, nome: local.nome, cidade: local.cidade })),
        ...filaModeracao.filter(pedido => pedido.estado === 'aprovado' && ['desconto-comunidade', 'parceiro-desconto'].includes(pedido.tipo))
            .map(pedido => ({ id: `pedido:${pedido.id}`, nome: pedido.dados.negocio || pedido.titulo, cidade: pedido.dados.cidade || '' }))
    ].filter(item => !descontosRemovidos.has(item.id));
    if (!publicados.length) { recipiente.textContent = 'Não há descontos publicados.'; return; }
    publicados.forEach(item => {
        const linha = document.createElement('article'); linha.className = 'pedido-moderacao';
        const titulo = document.createElement('h3'); titulo.textContent = item.nome;
        const local = document.createElement('p'); local.textContent = item.cidade;
        const remover = document.createElement('button'); remover.type = 'button'; remover.className = 'botao-remover'; remover.textContent = 'Eliminar desconto';
        remover.addEventListener('click', () => {
            if (!window.confirm(`Eliminar o desconto «${item.nome}»?`)) return;
            descontosRemovidos.add(item.id);
            localStorage.setItem('poupa-descontos-removidos-v1', JSON.stringify([...descontosRemovidos]));
            desenharDescontosAdmin(); atualizarResultados();
        });
        linha.append(titulo, local, remover); recipiente.append(linha);
    });
}
const listaDescontos = document.getElementById('lista-descontos');

const campoPesquisa = document.getElementById('termo-pesquisa');
const perfis = document.getElementById('filtro-perfil');
let categoriaAtiva = 'todos';

function normalizar(texto) {
    return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

const marcadores = locais.flatMap(local => {
    const listaPontos = local.pontos || [{ nome: local.nome, cidade: local.cidade, lat: local.lat, lng: local.lng }];
    return listaPontos.map(ponto => ({
        local,
        ponto,
        marker: L.marker([ponto.lat, ponto.lng]).bindPopup(
            `<b>${local.nome}</b>` +
            (ponto.nome !== local.nome ? `<br><i>${ponto.nome} (${ponto.cidade})</i>` : '') +
            `<br>${local.desconto}<br>Disponível para: ${local.publico}` +
            (local.link ? `<br><a href="${local.link}" target="_blank" rel="noopener noreferrer">Ver desconto oficial ↗</a>` : '')
        )
    }));
});

function atualizarResultados() {
    const termo = normalizar(campoPesquisa.value);
    const selecionados = [...document.querySelectorAll('input[name="perfil"]:checked')].map(input => input.value);
    const resultados = locais.filter(local => {
        if (descontosRemovidos.has(`local:${local.nome}`)) return false;
        const correspondeCategoria = categoriaAtiva === 'todos' || local.categoria === categoriaAtiva;
        const cidadesExtras = local.pontos ? local.pontos.map(p => `${p.nome} ${p.cidade}`).join(' ') : '';
        const correspondePesquisa = !termo || normalizar(`${local.nome} ${local.cidade} ${cidadesExtras}`).includes(termo);
        const correspondePerfil = !selecionados.length || !local.perfis.length || local.perfis.some(perfil => selecionados.includes(perfil));
        return correspondeCategoria && correspondePesquisa && correspondePerfil;
    });

    listaDescontos.replaceChildren();
    resultados.forEach(local => {
        const cartao = document.createElement('article');
        cartao.className = 'desconto-cartao';
        const categoria = document.createElement('div');
        categoria.className = 'desconto-categoria';
        categoria.textContent = nomesCategorias[local.categoria] || local.categoria;
        const loja = document.createElement('h3');
        loja.textContent = local.nome;
        const cidade = document.createElement('p');
        cidade.className = 'desconto-cidade';
        cidade.textContent = local.cidade;
        const oferta = document.createElement('p');
        oferta.className = 'desconto-valor';
        oferta.textContent = local.desconto;
        const aplicavel = document.createElement('p');
        aplicavel.className = 'desconto-publico';
        const rotulo = document.createElement('span');
        rotulo.textContent = 'Disponível para';
        const publico = document.createElement('strong');
        publico.textContent = local.publico;
        aplicavel.append(rotulo, publico);
        cartao.append(categoria, loja, cidade, oferta, aplicavel);

        if (local.link) {
            const botaoLink = document.createElement('a');
            botaoLink.href = local.link;
            botaoLink.target = '_blank';
            botaoLink.rel = 'noopener noreferrer';
            botaoLink.className = 'desconto-link';
            botaoLink.textContent = 'Aceder à página oficial ↗';
            cartao.append(botaoLink);
        }

        listaDescontos.appendChild(cartao);
    });
    const publicados = filaModeracao.filter(pedido => pedido.estado === 'aprovado' && ['desconto-comunidade', 'parceiro-desconto', 'parceiro-estabelecimento'].includes(pedido.tipo) && !descontosRemovidos.has(`pedido:${pedido.id}`));
    publicados.filter(pedido => {
        const perfisPedido = pedido.dados.perfis || ['todos'];
        const perfilOk = !selecionados.length || perfisPedido.includes('todos') || perfisPedido.some(perfil => selecionados.includes(perfil));
        const categoriaOk = categoriaAtiva === 'todos' || pedido.dados.categoria === categoriaAtiva;
        const pesquisaOk = !termo || normalizar(`${pedido.titulo} ${pedido.detalhe}`).includes(termo);
        return perfilOk && categoriaOk && pesquisaOk;
    }).forEach(pedido => {
        const cartao = document.createElement('article'); cartao.className = 'desconto-cartao';
        const categoria = document.createElement('div'); categoria.className = 'desconto-categoria'; categoria.textContent = nomesCategorias[pedido.dados.categoria] || 'Contributo aprovado';
        const titulo = document.createElement('h3'); titulo.textContent = pedido.dados.negocio || pedido.titulo;
        const cidade = document.createElement('p'); cidade.className = 'desconto-cidade'; cidade.textContent = pedido.dados.cidade || '';
        const oferta = document.createElement('p'); oferta.className = 'desconto-valor'; oferta.textContent = pedido.dados.detalhe || pedido.detalhe;
        const aplicavel = document.createElement('p'); aplicavel.className = 'desconto-publico';
        const rotulo = document.createElement('span'); rotulo.textContent = 'Disponível para';
        const publico = document.createElement('strong');
        const nomesPerfis = { estudante: 'Estudante universitário', senior: 'Sénior', professor: 'Professor' };
        const perfisDoDesconto = pedido.dados.perfis || ['todos'];
        publico.textContent = perfisDoDesconto.includes('todos') ? 'Todas as pessoas' : perfisDoDesconto.map(perfil => nomesPerfis[perfil] || perfil).join(', ');
        aplicavel.append(rotulo, publico);
        cartao.append(categoria, titulo, cidade, oferta, aplicavel); listaDescontos.appendChild(cartao);
    });
    const locaisVisiveis = new Set(resultados);
    marcadores.forEach(({ local, marker }) => {
        if (locaisVisiveis.has(local)) marker.addTo(map);
        else map.removeLayer(marker);
    });

    if (termo && resultados.length) {
        const pontosVisiveis = resultados.flatMap(local => 
            local.pontos || [{ nome: local.nome, cidade: local.cidade, lat: local.lat, lng: local.lng }]
        );
        const pontosDaCidade = pontosVisiveis.filter(p => normalizar(p.cidade).includes(termo));

        if (termo.length >= 3 && pontosDaCidade.length) {
            const centro = [
                pontosDaCidade.reduce((soma, p) => soma + p.lat, 0) / pontosDaCidade.length,
                pontosDaCidade.reduce((soma, p) => soma + p.lng, 0) / pontosDaCidade.length
            ];
            map.setView(centro, 12);
        } else if (pontosVisiveis.length === 1) {
            map.setView([pontosVisiveis[0].lat, pontosVisiveis[0].lng], 15);
            marcadores.find(item => item.local === resultados[0])?.marker.openPopup();
        }
    }
}

function filtrarCategoria(categoria) {
    categoriaAtiva = categoria;
    atualizarResultados();
}

filtrarCategoria('todos');

document.querySelectorAll('.categorias a').forEach(link => {
    link.addEventListener('click', function (evento) {
        evento.preventDefault();
        document.querySelector('.categorias a.ativa')?.classList.remove('ativa');
        this.classList.add('ativa');
        filtrarCategoria(this.dataset.categoria);
    });
});

document.getElementById('pesquisa-descontos').addEventListener('submit', evento => evento.preventDefault());
campoPesquisa.addEventListener('input', atualizarResultados);

const formLogin = document.getElementById('form-login');
document.querySelectorAll('.tipo-utilizador').forEach(botao => botao.addEventListener('click', () => {
    const tipo = botao.dataset.tipo;
    document.querySelectorAll('.tipo-utilizador').forEach(item => item.classList.toggle('selecionado', item === botao));
    formLogin.hidden = tipo === 'comum';
    perfis.hidden = tipo !== 'comum';
    document.getElementById('registo-parceiro').hidden = tipo !== 'parceiro';
    document.getElementById('submissoes-parceiro').hidden = true;
    document.getElementById('moderacao').hidden = true;
    document.getElementById('contributos').hidden = tipo !== 'comum';
    document.getElementById('mensagem-login').textContent = tipo === 'administrador'
        ? 'A autenticação real ainda não está ligada. O formulário abre a demonstração da moderação.'
        : 'Inicia sessão com o email da conta de parceiro aprovada.';
    if (tipo === 'comum') {
        document.body.classList.add('utilizador-entrou');
        document.getElementById('acesso').classList.add('concluido');
        document.getElementById('acesso').classList.add('comum-ativo');
        document.getElementById('sair-utilizador').hidden = false;
        document.querySelector('.hero').scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => map.invalidateSize(), 100);
        atualizarResultados();
    } else {
        document.body.classList.remove('utilizador-entrou');
        document.getElementById('titulo-login').textContent = `Iniciar sessão — ${tipo}`;
    }
}));
document.querySelectorAll('input[name="perfil"]').forEach(input => input.addEventListener('change', atualizarResultados));
document.getElementById('limpar-perfis').addEventListener('click', () => {
    document.querySelectorAll('input[name="perfil"]').forEach(input => input.checked = false);
    atualizarResultados();
});
document.getElementById('sair-utilizador').addEventListener('click', () => {
    document.body.classList.remove('utilizador-entrou');
    document.getElementById('acesso').classList.remove('concluido', 'comum-ativo');
    document.getElementById('sair-utilizador').hidden = true;
    document.getElementById('filtro-perfil').hidden = true;
    document.getElementById('contributos').hidden = true;
    document.querySelectorAll('.tipo-utilizador').forEach(item => item.classList.remove('selecionado'));
    document.getElementById('acesso').scrollIntoView({ behavior: 'smooth' });
});
formLogin.addEventListener('submit', evento => {
    evento.preventDefault();
    const tipo = document.querySelector('.tipo-utilizador.selecionado')?.dataset.tipo;
    if (tipo === 'administrador') {
        document.getElementById('moderacao').hidden = false;
        desenharFila();
        document.getElementById('mensagem-login').textContent = 'Demonstração: a autenticação e as permissões ainda não estão ligadas a um servidor.';
        document.getElementById('moderacao').scrollIntoView({ behavior: 'smooth' });
    } else if (contasParceiroAprovadas.includes(document.getElementById('email-login').value)) {
        parceiroAtual = { email: document.getElementById('email-login').value };
        document.getElementById('submissoes-parceiro').hidden = false;
        document.getElementById('form-submissao-parceiro').hidden = false;
        document.getElementById('estado-parceiro').textContent = 'Conta aprovada. As submissões ficam pendentes de aprovação administrativa.';
        document.getElementById('submissoes-parceiro').scrollIntoView({ behavior: 'smooth' });
    } else {
        document.getElementById('mensagem-login').textContent = 'Conta não encontrada ou ainda pendente de aprovação administrativa.';
    }
});

document.getElementById('form-conta-parceiro').addEventListener('submit', evento => {
    evento.preventDefault(); const dados = new FormData(evento.currentTarget);
    parceiroAtual = { nome: dados.get('negocio'), email: dados.get('email') };
    adicionarPedido('conta-parceiro', `Conta de parceiro: ${parceiroAtual.nome}`, `Email: ${parceiroAtual.email}`, parceiroAtual);
    document.getElementById('estado-conta-parceiro').textContent = 'Pedido enviado. A conta fica pendente de aprovação administrativa.';
    document.getElementById('email-login').value = parceiroAtual.email;
    evento.currentTarget.reset();
});
document.getElementById('form-contributo').addEventListener('submit', evento => {
    evento.preventDefault(); const dados = new FormData(evento.currentTarget);
    const perfisEscolhidos = [...evento.currentTarget.querySelectorAll('input[name="perfil-comunidade"]:checked')].map(input => input.value);
    const pedido = { ...Object.fromEntries(dados), perfis: perfisEscolhidos };
    adicionarPedido('desconto-comunidade', `Desconto sugerido: ${dados.get('negocio')}`, `${dados.get('detalhe')} · Cidade: ${dados.get('cidade')} · Categoria: ${nomesCategorias[dados.get('categoria')]} · Válido até: ${dados.get('validade')} · Destinado a: ${perfisEscolhidos.join(', ')}`, pedido);
    document.getElementById('estado-contributos').textContent = 'Sugestão enviada e pendente de autorização administrativa.'; evento.currentTarget.reset();
});
document.getElementById('form-validade').addEventListener('submit', evento => {
    evento.preventDefault(); const dados = new FormData(evento.currentTarget);
    const desatualizado = dados.get('estado') === 'desatualizado';
    adicionarPedido(desatualizado ? 'relato-desatualizado' : 'confirmacao-validade', `${desatualizado ? 'Verificar' : 'Confirmar'}: ${dados.get('desconto')}`, dados.get('detalhe') || 'Sem nota adicional.', Object.fromEntries(dados));
    document.getElementById('estado-contributos').textContent = desatualizado ? 'Relato enviado. A administração irá encaminhá-lo para verificação.' : 'Confirmação enviada e pendente de autorização administrativa.';
});
document.getElementById('form-submissao-parceiro').addEventListener('submit', evento => {
    evento.preventDefault(); const dados = Object.fromEntries(new FormData(evento.currentTarget));
    dados.perfis = [...evento.currentTarget.querySelectorAll('input[name="perfil-parceiro"]:checked')].map(input => input.value);
    adicionarPedido('parceiro-desconto', `Desconto submetido — ${dados.negocio}`, `Cidade: ${dados.cidade} · Categoria: ${nomesCategorias[dados.categoria]} · ${dados.detalhe} · Válido até: ${dados.validade} · Destinado a: ${dados.perfis.join(', ')}`, { ...dados, parceiro: parceiroAtual?.nome });
    document.getElementById('estado-parceiro').textContent = 'Desconto enviado. Será publicado apenas após aprovação administrativa.'; evento.currentTarget.reset();
});
document.getElementById('desconto-reportado').replaceChildren(...locais.map(local => { const opcao = document.createElement('option'); opcao.value = local.nome; opcao.textContent = local.nome; return opcao; }));
desenharFila();

document.querySelectorAll('.perfis-desconto').forEach(grupo => {
    grupo.addEventListener('change', evento => {
        if (evento.target.type !== 'checkbox') return;
        const caixas = [...grupo.querySelectorAll('input[type="checkbox"]')];
        const todos = caixas.find(caixa => caixa.value === 'todos');
        if (evento.target === todos && todos.checked) caixas.filter(caixa => caixa !== todos).forEach(caixa => caixa.checked = false);
        else if (evento.target !== todos && evento.target.checked) todos.checked = false;
        if (!caixas.some(caixa => caixa.checked)) todos.checked = true;
    });
});

const nomesPerfis = { estudante: 'Estudantes universitários', senior: 'Séniores', professor: 'Professores' };

function escaparHtml(texto) {
    return String(texto ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function carregarDescontos() {
    const { data, error } = await clienteSupabase
        .from('descontos')
        .select('nome, cidade, lat, lng, categoria_id, detalhe, descontos_perfis(perfil_id)')
        .eq('estado', 'aprovado');

    if (error || !data?.length) {
        console.error('Supabase:', error);
        return; // mantém a lista fixa
    }

    const novos = data
        .filter(d => d.lat !== null && d.lng !== null)
        .map(d => {
            const perfisDoDesconto = d.descontos_perfis.map(p => p.perfil_id);
            return {
                nome: d.nome,
                cidade: d.cidade,
                lat: d.lat,
                lng: d.lng,
                categoria: d.categoria_id,
                desconto: d.detalhe,
                publico: perfisDoDesconto.length
                    ? perfisDoDesconto.map(p => nomesPerfis[p] || p).join(', ')
                    : 'Todas as pessoas',
                perfis: perfisDoDesconto
            };
        });

    // Mantém os descontos fixos com múltiplos pontos ou link oficial (como a CP)
    const fixosEspeciais = locais.filter(l => Array.isArray(l.pontos) || l.link);
    locais.length = 0;
    locais.push(...novos, ...fixosEspeciais);

    marcadores.forEach(item => item.marker.remove());
    marcadores.length = 0;
    marcadores.push(...locais.flatMap(local => {
        const listaPontos = local.pontos || [{ nome: local.nome, cidade: local.cidade, lat: local.lat, lng: local.lng }];
        return listaPontos.map(ponto => ({
            local,
            ponto,
            marker: L.marker([ponto.lat, ponto.lng]).bindPopup(
                `<b>${escaparHtml(local.nome)}</b>` +
                (ponto.nome !== local.nome ? `<br><i>${escaparHtml(ponto.nome)} (${escaparHtml(ponto.cidade)})</i>` : '') +
                `<br>${escaparHtml(local.desconto)}<br>Disponível para: ${escaparHtml(local.publico)}` +
                (local.link ? `<br><a href="${local.link}" target="_blank" rel="noopener noreferrer">Ver desconto oficial ↗</a>` : '')
            )
        }));
    }));

    document.getElementById('desconto-reportado').replaceChildren(...locais.map(local => {
        const opcao = document.createElement('option');
        opcao.value = local.nome;
        opcao.textContent = local.nome;
        return opcao;
    }));

    atualizarResultados();
}

carregarDescontos();





