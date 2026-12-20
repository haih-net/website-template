import type { MeUserFragment } from 'app/gql/generated'
import { MessageCircle } from 'lucide-react'
import { CurrentUserDataRowStyled, CurrentUserDataStyled } from './styles'
import { TelegramAuthForm } from 'app/Custom/components/TelegramAuthForm'
import { CertificateKeys } from './CertificateKeys'
import { Balance } from './Balance'
import { Transactions } from './Transactions'
import { CurrentUserDataAccounts } from './Accounts'

export const CurrentUserData: React.FC<{ currentUser: MeUserFragment }> = ({
  currentUser,
}) => {
  const { EthAccount, TelegramAccount } = currentUser
  return (
    <CurrentUserDataStyled>
      <CurrentUserDataAccounts EthAccount={EthAccount} />

      {process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME && (
        <CurrentUserDataRowStyled>
          <span className="account-icon">
            <MessageCircle size={22} aria-hidden="true" />
          </span>
          <div className="account-copy">
            <strong>Telegram</strong>
            <span>
              {TelegramAccount?.username
                ? `@${TelegramAccount.username}`
                : TelegramAccount
                  ? 'Аккаунт привязан'
                  : 'Аккаунт не привязан'}
            </span>
          </div>
          {TelegramAccount ? (
            <span className="connected">Подключён</span>
          ) : (
            <TelegramAuthForm buttonSize="small" referrerToken={null} />
          )}
        </CurrentUserDataRowStyled>
      )}
      {import.meta.env.VITE_CLIENT_CERT_LOGIN === 'true' && (
        <CertificateKeys
          fingerprints={currentUser.certificateFingerprints ?? []}
        />
      )}
      <Balance currentUser={currentUser} />
      <Transactions />
    </CurrentUserDataStyled>
  )
}
