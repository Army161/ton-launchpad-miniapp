import { Artwork } from '../components/Artwork';
import { Link } from 'react-router-dom';
import { ConnectButton } from '../components/ConnectButton';
import { IconBell, IconEye, IconGear, IconLink, IconPencil, IconReceipt, IconShield, IconTon, IconWallet } from '../components/Icons';
import { TokenAvatar } from '../components/TokenAvatar';
import { AppHeader, MenuRow, Toggle } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useWallet } from '../context/WalletContext';
import { CONFIG, explorerUrl } from '../lib/config';
import { inviteLink } from '../lib/referral';
import { displayPrefs, formatSlippage, saveTradeSettings, tradeSettings } from '../lib/tradeSettings';
import styles from './Hub.module.css';

/** "Your Setup": the Telegram account, trade presets, app preferences, wallet links and the invite link. */
export function Profile() {
  const { user, isTelegram, loading } = useAuth();
  const { connected, address, friendlyAddress, connect, disconnect } = useWallet();
  const { showToast } = useToast();
  const settings = tradeSettings.use();
  const prefs = displayPrefs.use();
  const invite = connected && address ? inviteLink(address, CONFIG.twaReturnUrl, window.location.origin) : '';

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(invite);
      showToast('Invite link copied');
    } catch {
      showToast('Could not copy. Long-press the link to copy it');
    }
  }

  function setQuickReview(on: boolean) {
    if (!saveTradeSettings({ ...settings, quickReview: on })) showToast('Could not save. Storage is unavailable');
  }

  function setReduceMotion(on: boolean) {
    if (!displayPrefs.write({ ...prefs, reduceMotion: on })) showToast('Could not save. Storage is unavailable');
  }

  return (
    <div className={`page ${styles.page}`}>
      <AppHeader scene="wolf" title="Your" accent="Setup" action={<ConnectButton />} subtitle="Your account, trading defaults and app preferences." />

      <div className={`panel ${styles.row}`}>
        <TokenAvatar label={user?.firstName ?? 'Guest'} imageUrl={user?.photoUrl} size={52} />
        <div className={styles.rowMain}>
          <div className={styles.rowTitle}>{loading ? 'Loading…' : user?.firstName ?? 'Guest'}</div>
          <div className={styles.rowSub}>
            {user?.username ? `@${user.username}` : isTelegram ? 'Telegram account' : 'Open in Telegram to sign in'}
          </div>
        </div>
        {isTelegram && <span className="pill pill--ok">Telegram</span>}
      </div>

      <div className={styles.twoCol}>
        <section className="panel">
          <div className={styles.cardHead}>
            <div>
              <div className={styles.cardTitle}>Trade presets</div>
              <div className={styles.cardSub}>Used by Quick Buy and Quick Sell on every token.</div>
            </div>
            <MenuEditButton />
          </div>
          <span className={`caps-label ${styles.presetLabel}`}>Buy</span>
          <div className={styles.presetLine}>
            {settings.buyPresets.map((p) => (
              <span key={p} className="chip num">{p} TON</span>
            ))}
          </div>
          <span className={`caps-label ${styles.presetLabel}`}>Sell</span>
          <div className={styles.presetLine}>
            {settings.sellPercents.map((p) => (
              <span key={p} className="chip num">{p}%</span>
            ))}
          </div>
          <div className={styles.toggleRow} style={{ marginTop: 8 }}>
            <span className={styles.toggleText}>
              Quick review
              <span className={styles.toggleSub}>Show the summary sheet before your wallet opens.</span>
            </span>
            <Toggle checked={settings.quickReview} onChange={setQuickReview} label="Quick review" />
          </div>
          <p className={styles.note}>
            Slippage: buy {formatSlippage(settings.buySlippageBps)}, sell {formatSlippage(settings.sellSlippageBps)}.
          </p>
        </section>

        <section className="panel">
          <Artwork scene="headphones" inset />
          <div className={styles.cardTitle}>Preferences</div>
          <div className="menu" style={{ marginTop: 8 }}>
            <MenuRow icon={<IconBell size={20} />} label="Telegram alerts" sub="Price and launch alerts by message" trailing={<span className="planned">Planned</span>} />
            <MenuRow icon={<IconBell size={20} />} label="Quiet hours" trailing={<span className="planned">Planned</span>} />
            <MenuRow icon={<IconTon size={20} />} label="Display currency" value="TON" trailing={null} />
            <MenuRow
              icon={<IconEye size={20} />}
              label="Reduce motion"
              sub="Turns off shimmer and slide animations"
              trailing={<Toggle checked={prefs.reduceMotion} onChange={setReduceMotion} label="Reduce motion" />}
            />
          </div>
        </section>
      </div>

      <section className="panel">
        <div className={styles.cardTitle}>Wallet & trading</div>
        <div className="menu" style={{ marginTop: 8 }}>
          <MenuRow icon={<IconWallet size={20} />} label="Wallet" sub={connected ? friendlyAddress : 'Not connected'} to="/wallet" />
          <MenuRow icon={<IconGear size={20} />} label="Trade settings" sub="Presets, slippage and confirmations" to="/settings/trading" />
          <MenuRow icon={<IconReceipt size={20} />} label="Orders" sub="Pending trades from this device" to="/orders" />
          <MenuRow icon={<IconTon size={20} />} label="Network" value={CONFIG.network === 'mainnet' ? 'TON Mainnet' : 'TON Testnet'} trailing={null} />
          <MenuRow
            icon={<IconShield size={20} />}
            label="Trading fee"
            value={`${CONFIG.tradeFeePercent}%`}
            sub={`${CONFIG.creatorFeeShare}% to the creator, ${CONFIG.platformFeeShare}% to the platform`}
            trailing={null}
          />
        </div>
      </section>

      <section className="panel panel--glow">
        <Artwork scene="plane" inset />
        <div className={styles.cardHead}>
          <div>
            <div className={styles.cardTitle}>Invite & earn</div>
            <div className={styles.cardSub}>
              You earn {CONFIG.referrerFeeShare}% of the fee on buys made through your link (a share under 0.0005 TON is not
              paid, so buys under about 0.125 TON earn nothing).
            </div>
          </div>
          <IconLink size={22} />
        </div>
        {invite ? (
          <>
            <div className={styles.address}>{invite}</div>
            <div className={styles.rowActions}>
              <button type="button" className="btn-primary btn-sm" onClick={copyInvite}>Copy invite link</button>
              <a className="btn-secondary btn-sm" href={explorerUrl(address!)} target="_blank" rel="noreferrer">
                See verified referral receipts
              </a>
            </div>
          </>
        ) : (
          <p className={styles.note}>Connect your wallet to get your invite link. Your share is paid to that wallet.</p>
        )}
      </section>

      <button type="button" className={connected ? 'btn-secondary' : 'btn-primary'} onClick={connected ? disconnect : connect}>
        {connected ? `Disconnect ${friendlyAddress}` : 'Connect Wallet'}
      </button>
    </div>
  );
}

function MenuEditButton() {
  return (
    <Link to="/settings/trading" className={styles.iconBtn} aria-label="Edit trade presets">
      <IconPencil size={20} />
    </Link>
  );
}
