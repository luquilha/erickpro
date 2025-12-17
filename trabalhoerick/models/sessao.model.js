const { DataTypes } = require('sequelize');
const sequelize = require('../database');
const Endereco = require('./endereco.model');

const Sessao = sequelize.define('Sessao', {
  dataHora: {
    type: DataTypes.DATE,
    allowNull: false
  },

  local: {
    type: DataTypes.STRING,
    allowNull: true
  },

  capacidade: {
    type: DataTypes.INTEGER,
    defaultValue: 40
  },

  preco: {
    type: DataTypes.FLOAT,
    allowNull: true
  }
}, {
  tableName: 'sessoes',
  timestamps: true
});

Sessao.belongsTo(Endereco, {
  foreignKey: {
    name: 'enderecoId',
    allowNull: false
  }
});

Endereco.hasMany(Sessao, {
  foreignKey: 'enderecoId'
});

module.exports = Sessao;
