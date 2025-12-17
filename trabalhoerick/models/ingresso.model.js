const { DataTypes } = require('sequelize');
const sequelize = require('../database');

const Ingresso = sequelize.define('Ingresso', {
  preco: {
    type: DataTypes.FLOAT,
    allowNull: false
  }
});

module.exports = Ingresso;
