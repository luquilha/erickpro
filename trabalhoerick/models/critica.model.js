const { DataTypes } = require('sequelize');
const sequelize = require('../database');

const Critica = sequelize.define('Critica', {
  autor: {
    type: DataTypes.STRING,
    allowNull: false
  },
  texto: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  nota: {
    type: DataTypes.INTEGER,
    allowNull: false
  }
});

module.exports = Critica;
