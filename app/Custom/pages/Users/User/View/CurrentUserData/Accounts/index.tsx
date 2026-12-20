import { Wallet } from 'lucide-react'

import { MetaMaskAuth } from 'app/Custom/components/Auth/MetaMaskAuth'

import { CurrentUserDataRowStyled } from '../styles'
import { MeUserFragment } from 'app/gql/generated'
import { AUTH_PROVIDERS_METAMASK_ENABLED } from 'app/Custom/interfaces'

type CurrentUserDataAccountsProps = {
  EthAccount: MeUserFragment['EthAccount']
}

export const CurrentUserDataAccounts: React.FC<
  CurrentUserDataAccountsProps
> = ({ EthAccount }) => {
  return AUTH_PROVIDERS_METAMASK_ENABLED !== true ? null : (
    <>
      <h2>Подключённые аккаунты</h2>
      <p className="section-description">
        Привяжите аккаунт для дополнительного способа входа.
      </p>
      <CurrentUserDataRowStyled>
        <span className="account-icon">
          <Wallet size={22} aria-hidden="true" />
        </span>
        <div className="account-copy">
          <strong>MetaMask</strong>
          <span>{EthAccount?.address || 'Кошелёк не привязан'}</span>
        </div>
        {EthAccount ? (
          <span className="connected">Подключён</span>
        ) : (
          <MetaMaskAuth mode="link" referrerToken={null} />
        )}
      </CurrentUserDataRowStyled>
    </>
  )
}
