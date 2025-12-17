const { DataTypes } = require('sequelize');
const sequelize = require('../database');

const Endereco = sequelize.define('Endereco', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true
  },

  rua: {
    type: DataTypes.STRING,
    allowNull: false
  },

  numero: {
    type: DataTypes.STRING,
    allowNull: false
  },

  bairro: {
    type: DataTypes.STRING,
    allowNull: false
  },

  cidade: {
    type: DataTypes.STRING,
    allowNull: false
  },

  estado: {
    type: DataTypes.STRING(2),
    allowNull: false
  },

  cep: {
    type: DataTypes.STRING(9),
    allowNull: false
  },

  complemento: {
    type: DataTypes.STRING,
    allowNull: true
  }

}, {
  tableName: 'enderecos',
  timestamps: true
});

module.exports = Endereco;
