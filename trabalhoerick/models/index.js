const Filme = require('./filme.model');
const Sessao = require('./sessao.model');
const Ingresso = require('./ingresso.model');
const User = require('./user.model');
const Genero = require('./genero.model');
const Ator = require('./ator.model');
const Critica = require('./critica.model');

/* ASSOCIAÇÕES */
Filme.hasMany(Sessao, { foreignKey: 'filmeId', onDelete: 'CASCADE' });
Sessao.belongsTo(Filme, { foreignKey: 'filmeId' });

User.hasMany(Ingresso, { foreignKey: 'userId' });
Ingresso.belongsTo(User, { foreignKey: 'userId' });

Sessao.hasMany(Ingresso, { foreignKey: 'sessaoId', onDelete: 'CASCADE' });
Ingresso.belongsTo(Sessao, { foreignKey: 'sessaoId' });

Filme.belongsToMany(Genero, { through: 'FilmeGenero' });
Genero.belongsToMany(Filme, { through: 'FilmeGenero' });

Filme.belongsToMany(Ator, { through: 'FilmeAtor' });
Ator.belongsToMany(Filme, { through: 'FilmeAtor' });

Filme.hasMany(Critica, { foreignKey: 'filmeId' });
Critica.belongsTo(Filme, { foreignKey: 'filmeId' });

User.hasMany(Critica, { foreignKey: 'userId' });
Critica.belongsTo(User, { foreignKey: 'userId' });

module.exports = {
  Filme,
  Sessao,
  Ingresso,
  User,
  Genero,
  Ator,
  Critica
};
