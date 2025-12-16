const { DataTypes } = require("sequelize");
const db = require("../config/database");

const Filme = require("./filme.model");

const Sessao = db.define("Sessao", {
    dataHora: {
        type: DataTypes.DATE,
        allowNull: false
    }
    ,
    local: {
        type: DataTypes.STRING,
        allowNull: true
    },
    capacidade: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 40
    },
    preco: {
        type: DataTypes.FLOAT,
        allowNull: true
    }
});

// RELACIONAMENTO
Filme.hasMany(Sessao);
Sessao.belongsTo(Filme);

module.exports = Sessao;