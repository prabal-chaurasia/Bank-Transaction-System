const accountModel = require("../models/account.model")


async function createAccountController(req,res) {
    const userId  = req.user._id
    const status = req.body.status
    const currency = req.body.currency

    const account = await accountModel.create({
        user: userId,
        status,
        currency
    })

    res.status(201).json({
        message: "Account created successfully",
        account
    })
}

async function getUserAccountController(req,res) {
    const accounts = await accountModel.find({
        user: req.user._id
    })

    return res.status(200).json({

        accounts: accounts
    })
}

async function getAccountBalanceController(req,res) {
    const accountId = req.params.accountId
    
    const account = await accountModel.findOne({
        _id: accountId,
        user: req.user._id
    })

    if (!account) {
        return res.status(404).json({
            message: "Account not found"
        })
    }

    const balance = await account.getBalance()

    return res.status(200).json({
        accountId: accountId,
        balance: balance
    })
}

module.exports = {createAccountController, getUserAccountController, getAccountBalanceController}