import { useWallet } from '../context/WalletContext';
import { IconDiamond } from './Icons';
import styles from './ConnectButton.module.css';

/** The "◇ Connect" pill in the header. Connected, it shows the short address and disconnects on tap. */
export function ConnectButton() {
  const { connected, friendlyAddress, connect, disconnect } = useWallet();
  return (
    <button
      type="button"
      className={`${styles.btn}${connected ? ` ${styles.connected}` : ''}`}
      onClick={connected ? disconnect : connect}
      aria-label={connected ? `Wallet ${friendlyAddress}. Disconnect` : 'Connect TON wallet'}
    >
      <IconDiamond size={16} />
      <span>{connected ? friendlyAddress : 'Connect'}</span>
    </button>
  );
}
