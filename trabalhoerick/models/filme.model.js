const { DataTypes } = require('sequelize');
const sequelize = require('../database');

const Filme = sequelize.define('Filme', {
  nome: {
    type: DataTypes.STRING,
    allowNull: false
  }
});

module.exports = Filme;
