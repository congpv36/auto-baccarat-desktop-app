import { Account, SportsBookProviders } from '@db/model'
import { SportsBookProvidersType } from '@db/schema/sportsBookProvidersSchema'
import { BrowserWindow } from 'electron'

import { AccountType } from '@shared/common/types'
import { STATUS_ACCOUNT } from '@shared/main/constants'

import { handleGetDataSportsBook } from '@/browserWindows/service/handleGetDataSportsBook'
import { handleLoginAccount } from '@/browserWindows/service/handleLoginLogoutAccount'

// Accounts that already finished a bet session in the current switch round, per platform
const switchRounds = new Map<string, Set<AccountType['id']>>()

/** Starts a new switch round, e.g. when the user logs in an account manually. */
export function resetSwitchRound(platformName: string) {
  switchRounds.delete(platformName)
}

export function handleMoveAccountToEnd(account: AccountType, mainWindow: BrowserWindow) {
  const currentAccount = Account.findOne<AccountType>({ id: account.id })
  if (!currentAccount) return

  const listAccount = Account.findAll({
    platformName: currentAccount.platformName
  }) as AccountType[]

  if (listAccount.length <= 1) {
    handleLoginAccount(account, mainWindow)
    return
  }

  const otherAccounts = listAccount.filter((acc) => acc.id !== currentAccount.id)

  if (
    currentAccount.orderID === 1 &&
    listAccount.length === 2 &&
    otherAccounts.some((acc) => acc.status === STATUS_ACCOUNT.LOGOUT)
  ) {
    handleLoginAccount(account, mainWindow)
    return
  }

  handleLoginAccount(moveAccountToEnd(account, currentAccount, listAccount), mainWindow)
}

/**
 * Rotates the active (orderID 1) account to the end after its bet session ends
 * (success count or credit reached) and logs in the account moved up to orderID 1.
 * The rotated account is marked logged out so its crawl worker stops. Once every account
 * has had its turn the round ends: the order is restored and no account is logged in.
 */
export function handleSwitchAccount(
  account: AccountType,
  reason: string,
  mainWindow: BrowserWindow
) {
  const currentAccount = Account.findOne<AccountType>({ id: account.id })
  if (!currentAccount) return

  const listAccount = Account.findAll({
    platformName: currentAccount.platformName
  }) as AccountType[]
  if (listAccount.length <= 1) return

  const round = switchRounds.get(currentAccount.platformName) ?? new Set()
  switchRounds.set(currentAccount.platformName, round)
  round.add(currentAccount.id)

  const nextAccount = moveAccountToEnd(account, currentAccount, listAccount)
  // The next account already bet this round: every account has had its turn, so stop here
  const roundFinished = round.has(nextAccount.id)
  if (roundFinished) switchRounds.delete(currentAccount.platformName)

  const switchedAccount = Account.update(
    { id: currentAccount.id },
    {
      status: STATUS_ACCOUNT.LOGIN,
      statusLogin: null,
      cookie: null,
      socketUrl: null,
      host: null,
      textLog: roundFinished
        ? `${reason} - all accounts finished, stopped`
        : `${reason} - switched account`
    }
  )
  if (!mainWindow.isDestroyed()) mainWindow.webContents.send('DataUpdateAccount', switchedAccount)

  if (!roundFinished) {
    handleLoginAccount(nextAccount, mainWindow)
    return
  }

  if (!mainWindow.isDestroyed()) {
    const sportsBookProviders = SportsBookProviders.findAll()[0] as SportsBookProvidersType
    mainWindow.webContents.send(
      'GetDataSportsBookUpdate',
      handleGetDataSportsBook(sportsBookProviders.idSportsBook)
    )
    mainWindow.webContents.send('SwitchRoundFinished', {
      platformName: currentAccount.platformName,
      loginID: currentAccount.loginID
    })
  }
}

/** Moves the account to the end of the order and returns the account that should log in next. */
function moveAccountToEnd(
  account: AccountType,
  currentAccount: AccountType,
  listAccount: AccountType[]
): AccountType {
  const otherAccounts = listAccount.filter((acc) => acc.id !== currentAccount.id)
  const inProgressAccount = otherAccounts.find((acc) => acc.status === STATUS_ACCOUNT.IN_PROGRESS)

  if (!inProgressAccount) {
    return moveAccountToEndDefault(account, currentAccount, listAccount)
  }

  return moveAccountToEndKeepInProgress(account, currentAccount, otherAccounts, listAccount.length)
}

function moveAccountToEndDefault(
  account: AccountType,
  currentAccount: AccountType,
  listAccount: AccountType[]
): AccountType {
  const movingOrderID = currentAccount.orderID
  const lastOrderID = listAccount.length

  const accountsAfter = listAccount.filter(
    (acc) => acc.id !== currentAccount.id && acc.orderID > movingOrderID
  )
  const replacedAccount = accountsAfter.find((acc) => acc.orderID === movingOrderID + 1)

  accountsAfter.forEach((acc) => Account.update({ id: acc.id }, { orderID: acc.orderID - 1 }))
  Account.update({ id: currentAccount.id }, { orderID: lastOrderID })

  return replacedAccount ?? account
}

function moveAccountToEndKeepInProgress(
  account: AccountType,
  currentAccount: AccountType,
  otherAccounts: AccountType[],
  totalAccounts: number
): AccountType {
  const movingOrderID = currentAccount.orderID

  const fixedOrderIDs = new Set(
    otherAccounts
      .filter((acc) => acc.status === STATUS_ACCOUNT.IN_PROGRESS)
      .map((acc) => acc.orderID)
  )

  const movableAccounts = otherAccounts
    .filter((acc) => !fixedOrderIDs.has(acc.orderID))
    .sort((a, b) => a.orderID - b.orderID)
  movableAccounts.push(currentAccount)

  const availableOrderIDs = Array.from({ length: totalAccounts }, (_, index) => index + 1).filter(
    (orderID) => !fixedOrderIDs.has(orderID)
  )

  let replacedAccount: AccountType | undefined

  movableAccounts.forEach((acc, index) => {
    const newOrderID = availableOrderIDs[index]

    if (newOrderID === movingOrderID && acc.id !== currentAccount.id) {
      replacedAccount = acc
    }

    if (acc.orderID !== newOrderID) {
      Account.update({ id: acc.id }, { orderID: newOrderID })
    }
  })

  return replacedAccount ?? account
}
