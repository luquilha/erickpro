const express = require('express');
const serve = express();
const exphbs = require('express-handlebars');
const db = require('./config/database');

const crypto = require('crypto');
const User = require('./models/user.model');
const session = require('express-session');

//models
const Filme = require('./models/filme.model');
const Genero = require('./models/genero.model');
const Sessao = require('./models/sessao.model');
const Ingresso = require('./models/ingresso.model');
const Ator = require('./models/ator.model');
const Critica = require('./models/critica.model');

//porta do servidor
const port = 3000;

serve.use(express.urlencoded({ extended: true }));
serve.use(express.json());

// session (simples, para exemplo)
serve.use(session({
  secret: 'troque-essa-chave-por-uma-segura',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false }
}));

function isAdmin(req, res, next) {
  if (req.session && req.session.user && req.session.user.role === 'admin') return next();
  return res.status(403).send('Acesso negado: administrador apenas');
}
function isAuth(req, res, next) {
  if (req.session && req.session.user) return next();
  // se requisicao AJAX / fetch JSON, enviar 401
  if (req.xhr || req.headers.accept.indexOf('application/json') === 0) {
    return res.status(401).json({ message: 'Login necessário' });
  }
  return res.redirect('/auth/login');
}
// deixar user e isAdmin disponíveis em todas as views
serve.use((req, res, next) => {
  res.locals.user = req.session && req.session.user;
  res.locals.isAdmin = !!(res.locals.user && res.locals.user.role === 'admin');
  next();
});
serve.engine('handlebars', exphbs.engine({ defaultLayout: false }));
serve.set('view engine', 'handlebars');

// Associações many-to-many entre Filme <-> Genero e Filme <-> Ator
Filme.belongsToMany(Genero, { through: 'FilmeGenero' });
Genero.belongsToMany(Filme, { through: 'FilmeGenero' });

Filme.belongsToMany(Ator, { through: 'FilmeAtor' });
Ator.belongsToMany(Filme, { through: 'FilmeAtor' });

// associações entre usuário e críticas/ingressos (usar foreignKey consistente 'userId')
User.hasMany(Critica, { foreignKey: 'userId' });
Critica.belongsTo(User, { foreignKey: 'userId' });

User.hasMany(Ingresso, { foreignKey: 'userId' });
Ingresso.belongsTo(User, { foreignKey: 'userId' });



// filme // 


// tela inicial: mostrar lista de filmes (home)
serve.get('/', async (req, res) => {
  try {
    const filmes = await Filme.findAll({ raw: true });
    const user = req.session && req.session.user;
    return res.render('filme/home', { filmes, user, isAdmin: !!(user && user.role === 'admin') });
  } catch (e) {
    console.error('Erro ao carregar home:', e.message);
    return res.status(500).send('Erro ao carregar home');
  }
});

//listar filmes
serve.get('/filmes', async (req, res) => {
  try {
    const filmes = await Filme.findAll({ raw: true });
    res.render('filme/listarFilmes', { filmes });
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao buscar filmes");
  }
});

//cadastrar novo filme (apenas admin)
serve.get('/filmes/novo', isAdmin, (req, res) => {
  res.render('filme/cadastrarFilme');
});

//ver filme
serve.get('/filmes/ver/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const filme = await Filme.findByPk(id);
    if (!filme) return res.status(404).send('Filme não encontrado');

    // buscar generos e atores associados via associação
    const generos = await filme.getGeneros ? await filme.getGeneros() : [];
    const atores = await filme.getAtores ? await filme.getAtores() : [];

    // buscar sessoes do filme com ingressos
    const sessoes = await Sessao.findAll({ where: { filmeId: id }, include: [Ingresso] });

      // buscar críticas do filme
      const criticas = await Critica.findAll({ where: { filmeId: id }, include: [User] });

    // calcular ingressos vendidos por sessão e por filme, e coletar preços
    const MAX_TICKETS_PER_SESSION = 40;
    let vendidosTotal = 0;
    const priceSet = new Set();
    const sessoesData = sessoes.map(s => {
      const ingressosArr = (s.Ingressos || []);
      const vendidosSessao = ingressosArr.length;
      ingressosArr.forEach(i => { if (i.preco) priceSet.add(i.preco); });
      vendidosTotal += vendidosSessao;
      const disponiveisSessao = Math.max(0, MAX_TICKETS_PER_SESSION - vendidosSessao);
      return Object.assign({}, s.toJSON(), { vendidosSessao, disponiveisSessao });
    });

    // preparar dados para template
    res.render('filme/detalharFilme', {
      filme: filme.toJSON(),
      generos: generos.map(g => g.toJSON()),
      atores: atores.map(a => a.toJSON()),
      sessoes: sessoesData,
      vendidos: vendidosTotal,
      disponiveis_total: sessoesData.reduce((acc, s) => acc + s.disponiveisSessao, 0),
      precos: Array.from(priceSet)
      ,criticas: criticas.map(c=>c.toJSON())
    });
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao buscar filme");
  }
});

//editar filme (apenas admin)
serve.get('/filmes/:id/editar', isAdmin, async (req, res) => {
  try {
    const filme = await Filme.findByPk(req.params.id, { raw: true });
    res.render('filme/editarFilme', { filme });
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao buscar filme para editar");
  }
});

serve.post('/filmes/:id/editar', isAdmin, async (req, res) => {
  try {
    const filme = await Filme.findByPk(req.params.id);
    filme.nome = req.body.nome;
    await filme.save();
    res.redirect('/filmes');
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao editar filme");
  }
});

//criar filme (apenas admin)
serve.post('/filmes', isAdmin, async (req, res) => {
  try {
    const { nome, generos, atores, dataHora, local, preco, capacidade } = req.body;
    // criar filme
    const filme = await Filme.create({ nome });

    // gerar/associar generos (enviar como lista separada por vírgula)
    if (generos) {
      const nomesGenero = generos.split(',').map(s => s.trim()).filter(Boolean);
      for (const nomeG of nomesGenero) {
        const [g] = await Genero.findOrCreate({ where: { nome: nomeG }, defaults: { nome: nomeG } });
        if (filme.addGenero) await filme.addGenero(g);
      }
    }

    // gerar/associar atores (lista separada por vírgula)
    if (atores) {
      const nomesAtor = atores.split(',').map(s => s.trim()).filter(Boolean);
      for (const nomeA of nomesAtor) {
        const [a] = await Ator.findOrCreate({ where: { nome: nomeA }, defaults: { nome: nomeA } });
        if (filme.addAtor) await filme.addAtor(a);
      }
    }

    // criar uma sessão inicial para este filme com informações fornecidas
    if (dataHora) {
      await Sessao.create({
        dataHora: dataHora,
        local: local || null,
        capacidade: capacidade ? parseInt(capacidade) : 40,
        preco: preco ? parseFloat(preco) : null,
        filmeId: filme.id
      });
    }

    res.redirect('/filmes');
  } catch (e) {
    console.error('Erro ao criar filme:', e);
    if (e && e.errors) console.error('Detalhes Sequelize:', e.errors);
    res.status(500).send("Erro ao criar filme");
  }
});

//excluir filme (apenas admin)
serve.post('/filmes/excluir/:id', isAdmin, async (req, res) => {
  try {
    const filme = await Filme.findByPk(req.params.id);
    await filme.destroy();
    res.redirect('/filmes');
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao excluir filme");
  }
});



// genero //


//listar generos
serve.get('/generos', async (req, res) => {
  try {
    const generos = await Genero.findAll();
    res.render('genero/listarGeneros', { generos });
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao buscar gêneros");
  }
});

//cadastrar genero (apenas admin)
serve.get('/generos/novo', isAdmin, (req, res) => res.render('genero/cadastrarGenero'));

serve.post('/generos', isAdmin, async (req, res) => {
  try {
    await Genero.create({ nome: req.body.nome });
    res.redirect('/generos');
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao criar gênero");
  }
});

//editar genero (apenas admin)
serve.get('/generos/:id/editar', isAdmin, async (req, res) => {
  try {
    const genero = await Genero.findByPk(req.params.id);
    res.render('genero/editarGenero', { genero });
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao editar gênero");
  }
});

serve.post('/generos/:id/editar', isAdmin, async (req, res) => {
  try {
    const genero = await Genero.findByPk(req.params.id);
    genero.nome = req.body.nome;
    await genero.save();
    res.redirect('/generos');
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao editar gênero");
  }
});

//excluir genero (apenas admin)
serve.post('/generos/excluir/:id', isAdmin, async (req, res) => {
  try {
    const genero = await Genero.findByPk(req.params.id);
    await genero.destroy();
    res.redirect('/generos');
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao excluir gênero");
  }
});



// sessao //


//listar sessoes
serve.get('/sessoes', async (req, res) => {
  try {
    const sessoes = await Sessao.findAll({ include: Filme });
    res.render('sessao/listarSessoes', { sessoes });
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao buscar sessões");
  }
});

//cadastrar sessao
serve.get('/sessoes/novo', async (req, res) => {
  const filmes = await Filme.findAll();
  res.render('sessao/cadastrarSessao', { filmes });
});

serve.post('/sessoes', async (req, res) => {
  try {
    await Sessao.create({
      dataHora: req.body.dataHora,
      filmeId: req.body.filmeId
    });
    res.redirect('/sessoes');
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao criar sessão");
  }
});

//excluir sessao
serve.post('/sessoes/excluir/:id', async (req, res) => {
  try {
    const sessao = await Sessao.findByPk(req.params.id);
    await sessao.destroy();
    res.redirect('/sessoes');
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao excluir sessão");
  }
});



// INGRESSO //


//listar ingressos
serve.get('/ingressos', async (req, res) => {
  try {
    const ingressos = await Ingresso.findAll({ include: Sessao });
    res.render('ingresso/listarIngressos', { ingressos });
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao buscar ingressos");
  }
});

//comprar ingresso
serve.get('/ingressos/novo', async (req, res) => {
  const sessoes = await Sessao.findAll();
  res.render('ingresso/comprarIngresso', { sessoes });
});

serve.post('/ingressos', isAuth, async (req, res) => {
  try {
    const sessaoId = req.body.sessaoId;
    const sessao = await Sessao.findByPk(sessaoId);
    if (!sessao) return res.status(404).send('Sessão não encontrada');

    // usar preço da requisição se fornecido, senão usar o preço da sessão
    const preco = req.body.preco ? parseFloat(req.body.preco) : (sessao.preco ? parseFloat(sessao.preco) : null);

    const capacidade = sessao.capacidade ? parseInt(sessao.capacidade) : 40;
    const vendidos = await Ingresso.count({ where: { sessaoId } });
    if (vendidos >= capacidade) {
      return res.status(400).send('Ingressos esgotados para esta sessão');
    }

    await Ingresso.create({ preco, sessaoId, userId: req.session.user.id });
    res.redirect('/ingressos');
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao comprar ingresso");
  }
});

//excluir ingresso
serve.post('/ingressos/excluir/:id', async (req, res) => {
  try {
    const ingresso = await Ingresso.findByPk(req.params.id);
    await ingresso.destroy();
    res.redirect('/ingressos');
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao excluir ingresso");
  }
});



// ator //


//listar atores
serve.get('/atores', async (req, res) => {
  try {
    const atores = await Ator.findAll();
    res.render('ator/listarAtores', { atores });
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao buscar atores");
  }
});

//cadastrar ator (apenas admin)
serve.get('/atores/novo', isAdmin, (req, res) => res.render('ator/cadastrarAtor'));

serve.post('/atores', isAdmin, async (req, res) => {
  try {
    await Ator.create({ nome: req.body.nome });
    res.redirect('/atores');
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao criar ator");
  }
});

//editar ator (apenas admin)
serve.get('/atores/:id/editar', isAdmin, async (req, res) => {
  try {
    const ator = await Ator.findByPk(req.params.id);
    res.render('ator/editarAtor', { ator });
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao editar ator");
  }
});

serve.post('/atores/:id/editar', isAdmin, async (req, res) => {
  try {
    const ator = await Ator.findByPk(req.params.id);
    ator.nome = req.body.nome;
    await ator.save();
    res.redirect('/atores');
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao editar ator");
  }
});

//excluir ator (apenas admin)
serve.post('/atores/excluir/:id', isAdmin, async (req, res) => {
  try {
    const ator = await Ator.findByPk(req.params.id);
    await ator.destroy();
    res.redirect('/atores');
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao excluir ator");
  }
});



// critica //


//listar criticas
serve.get('/criticas', async (req, res) => {
  try {
    const criticas = await Critica.findAll({ include: Filme });
    res.render('critica/listarCriticas', { criticas });
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao buscar críticas");
  }
});

//cadastrar critica
serve.get('/criticas/novo', isAuth, async (req, res) => {
  const filmes = await Filme.findAll();
  res.render('critica/cadastrarCritica', { filmes });
});

serve.post('/criticas', isAuth, async (req, res) => {
  try {
    const user = req.session.user;
    await Critica.create({
      autor: user.username,
      texto: req.body.texto,
      nota: req.body.nota,
      filmeId: req.body.filmeId,
      userId: user.id
    });
    res.redirect('/criticas');
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao criar crítica");
  }
});

//excluir critica
serve.post('/criticas/excluir/:id', async (req, res) => {
  try {
    const critica = await Critica.findByPk(req.params.id);
    await critica.destroy();
    res.redirect('/criticas');
  } catch (e) {
    console.log(e.message);
    res.status(500).send("Erro ao excluir crítica");
  }
});



// pra ve se o banco da pegando //

// rotas de auth (registro/login)
serve.get('/auth/register', (req, res) => res.render('auth/register'));
serve.get('/auth/login', (req, res) => res.render('auth/login'));

serve.post('/auth/register', async (req, res) => {
  try {
    const { username, password, role } = req.body;
    if (!username || !password || !role) return res.status(400).json({ message: 'username, password e role são necessários' });
    const exists = await User.findOne({ where: { username } });
    if (exists) return res.status(400).json({ message: 'Usuário já existe' });
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    const passwordHash = `${salt}:${derived}`;
    const user = await User.create({ username, passwordHash, role });
    return res.status(201).json({ message: 'Usuário cadastrado', username: user.username, role: user.role });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erro no servidor' });
  }
});

serve.post('/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ message: 'username e password são necessários' });
    const user = await User.findOne({ where: { username } });
    if (!user) return res.status(401).json({ message: 'Credenciais inválidas' });
    const [salt, stored] = user.passwordHash.split(':');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    if (derived !== stored) return res.status(401).json({ message: 'Credenciais inválidas' });
    // armazenar no session
    req.session.user = { id: user.id, username: user.username, role: user.role };
    return res.json({ message: 'Login bem sucedido', username: user.username, role: user.role });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Erro no servidor' });
  }
});


// sincronizar banco. Usar `alter: true` para atualizar esquema sem dropar dados
db.sync({ alter: true })
  .then(() => console.log('Banco sincronizado (alter)'))
  .catch(erro => console.log('Erro ao sincronizar banco: ' + erro));

serve.listen(port, () => {
  console.log(`Servidor em execução: http://localhost:${port}`);
});
