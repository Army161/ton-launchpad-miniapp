import { Address } from '@ton/core';
import { CHAIN, UserRejectsError, useTonConnectUI, useTonWallet } from '@tonconnect/ui-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  claimSend,
  DEPLOY_VALUE,
  factoryInfoProblem,
  forgetSend,
  MAINNET_FACTORY,
  MIN_DEPLOYER_BALANCE,
  pendingSend,
  planFactoryDeploy,
  releaseSend,
  safeSendStore,
  SEND_VALID_SECONDS,
  sendSurvivesReload,
  type FactoryPlan,
  type SendLocks,
} from '../lib/factoryDeploy';
import { checkMainnetDex, confirmBeforeSend, mainnetReader } from '../lib/factoryDeployChain';
import styles from './DeployFactory.module.css';

// One-time mainnet factory deploy, approved in the owner's wallet app (docs/EXECUTION.md, "Factory deploy from a wallet app"). Always mainnet,
// whatever network the rest of the app is built for. Served only where VITE_FACTORY_DEPLOY_PAGE is "on".

type State =
  | { kind: 'idle' }
  | { kind: 'checking'; beforeSend?: boolean; unsaved?: boolean }
  | { kind: 'ready'; plan: FactoryPlan; source: string; balance: bigint; note?: string }
  | { kind: 'approve'; plan: FactoryPlan; unsaved?: boolean }
  | { kind: 'waiting'; plan: FactoryPlan; unsaved?: boolean }
  | { kind: 'late'; plan: FactoryPlan; until: number; unsaved?: boolean }
  | { kind: 'done'; plan: FactoryPlan; launches: bigint }
  | { kind: 'error'; message: string; unsaved?: boolean };

const POLL_MS = 4000;
const POLLS = 45;

const PINNED = {
  router: Address.parse(MAINNET_FACTORY.stonRouter),
  ptonMaster: Address.parse(MAINNET_FACTORY.ptonMaster),
  ptonWallet: Address.parse(MAINNET_FACTORY.ptonWallet),
};
/** The one send this page asked a wallet for is remembered across a reload (a phone may reload on the way back). */
const sends = safeSendStore(() => window.localStorage);
/** Web Locks, where the browser has them: the final look-and-record before a send is then one step for all tabs. */
const browserLocks = (): SendLocks | undefined => {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  return locks ? { request: (name, run) => locks.request(name, run) } : undefined;
};
/**
 * True while this page view has an unresolved send that a reload would forget (storage closed or full). Kept beside
 * `sends`, whose memory has the same lifetime, so that a check and an error can carry the warning too.
 */
let unsavedPending = false;
const nowSeconds = () => Math.floor(Date.now() / 1000);
/** "Do not send again", with the "do not reload" warning whenever a reload would lose the record of that send. */
const lateFor = (plan: FactoryPlan, until: number): State => ({ kind: 'late', plan, until, unsaved: !sendSurvivesReload(sends, plan.factory) });
const clock = (seconds: number) => new Date(seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong.');
const ton = (nano: bigint) => (Number(nano) / 1e9).toFixed(2);
const contract = (a: Address) => a.toString({ bounceable: true, testOnly: false });
const walletForm = (a: Address) => a.toString({ bounceable: false, testOnly: false });

export function DeployFactory() {
  const [tonConnectUI] = useTonConnectUI();
  const wallet = useTonWallet();
  const reader = useMemo(() => mainnetReader(), []);
  const [last, setState] = useState<State>({ kind: 'idle' });
  const [copied, setCopied] = useState(false);
  /** Only the newest check or deploy may change the page. */
  const turn = useRef(0);

  const owner = wallet?.account.address ?? null;
  const onMainnet = wallet?.account.chain === CHAIN.MAINNET;
  /** Without a mainnet wallet nothing of an earlier check is shown. */
  const state: State = owner && onMainnet ? last : { kind: 'idle' };

  const verify = useCallback(
    async (plan: FactoryPlan): Promise<State> => {
      // Called only once the factory is on-chain: whatever was sent is resolved.
      forgetSend(sends, plan.factory);
      unsavedPending = false;
      const info = await reader.factoryInfo(plan.factory);
      const problem = factoryInfoProblem(info, plan);
      return problem ? { kind: 'error', message: `${problem} Do not use this factory; send this message to Claude.` } : { kind: 'done', plan, launches: info.launchCount };
    },
    [reader],
  );

  const check = useCallback(
    async (ownerRaw: string) => {
      const mine = ++turn.current;
      const show = (next: State) => {
        if (turn.current === mine) setState(next);
      };
      show({ kind: 'checking', unsaved: unsavedPending });
      try {
        const dex = await checkMainnetDex(reader, PINNED);
        const plan = await planFactoryDeploy({
          owner: Address.parse(ownerRaw),
          treasury: Address.parse(MAINNET_FACTORY.treasury),
          router: dex.router,
          ptonWallet: dex.ptonWallet,
        });
        if (await reader.isDeployed(plan.factory)) {
          show(await verify(plan));
          return;
        }
        // A send that was asked for and neither refused nor seen on-chain may still arrive: verify only, no second send.
        const pending = pendingSend(sends, plan.factory, nowSeconds());
        if (pending && !pending.expired) {
          show(lateFor(plan, pending.until));
          return;
        }
        if (pending) forgetSend(sends, plan.factory);
        // No unresolved send is left for this factory: nothing a reload could forget.
        unsavedPending = false;
        show({
          kind: 'ready',
          plan,
          source: dex.source,
          balance: await reader.balance(plan.owner),
          note: pending ? 'The earlier request expired without reaching the network, so you can send again.' : undefined,
        });
      } catch (err) {
        show({ kind: 'error', message: errorText(err), unsaved: unsavedPending });
      }
    },
    [reader, verify],
  );

  useEffect(() => {
    if (owner && onMainnet) void check(owner);
    else turn.current++;
  }, [owner, onMainnet, check]);

  // Leaving the page ends whatever is running: a check before a send that is still pending must not go on to record
  // a send and open the wallet for a page that is no longer shown.
  useEffect(
    () => () => {
      turn.current++;
    },
    [],
  );

  const deploy = useCallback(
    async (ready: Extract<State, { kind: 'ready' }>) => {
      const { plan } = ready;
      const mine = ++turn.current;
      const show = (next: State) => {
        if (turn.current === mine) setState(next);
      };
      // The router checks again, now, before every send and every retry. A failure here stops before the wallet is asked.
      show({ kind: 'checking', beforeSend: true });
      try {
        const pending = pendingSend(sends, plan.factory, nowSeconds());
        if (pending && !pending.expired) {
          show(lateFor(plan, pending.until));
          return;
        }
        if ((await confirmBeforeSend(reader, PINNED, plan)) === 'deployed') {
          show(await verify(plan));
          return;
        }
      } catch (err) {
        show({ kind: 'error', message: `${errorText(err)} Nothing was sent.` });
        return;
      }
      if (turn.current !== mine) return;
      const validUntil = nowSeconds() + SEND_VALID_SECONDS;
      // Remembered before the wallet opens: the page may be reloaded while the wallet app is in front. The checks
      // above took about ten seconds, so the look for an unresolved send is repeated here, in one step with the
      // record that every tab shares: a second tab that was also on "ready" gets "Do not send again", not a wallet.
      let claim: Awaited<ReturnType<typeof claimSend>>;
      try {
        claim = await claimSend(sends, plan.factory, validUntil, nowSeconds(), browserLocks());
      } catch (err) {
        show({ kind: 'error', message: `${errorText(err)} Nothing was sent.` });
        return;
      }
      if (!claim.claimed) {
        show(lateFor(plan, claim.until));
        return;
      }
      if (turn.current !== mine) {
        // The page was left while the claim was taken: nothing was asked of the wallet, so this claim is given up.
        // Only this claim: a record another tab has written since is not touched.
        void releaseSend(sends, plan.factory, validUntil, browserLocks()).catch(() => undefined);
        return;
      }
      // Storage closed or full: the record lives only in this page view, and a reload would offer the deploy again.
      const unsaved = !sendSurvivesReload(sends, plan.factory);
      unsavedPending = unsaved;
      const late = lateFor(plan, pendingSend(sends, plan.factory, nowSeconds())?.until ?? validUntil);
      show({ kind: 'approve', plan, unsaved });
      try {
        await tonConnectUI.sendTransaction({
          validUntil,
          network: CHAIN.MAINNET,
          messages: [plan.message],
        });
      } catch (err) {
        // Only a refusal in the wallet proves nothing was sent. After any other failure the transaction may still
        // have gone out, so the page offers a check, not a second send.
        if (err instanceof UserRejectsError) {
          await releaseSend(sends, plan.factory, validUntil, browserLocks()).catch(() => undefined);
          unsavedPending = false;
          show({ ...ready, note: 'You declined it in the wallet, so nothing was sent. You can try again.' });
        } else show(late);
        return;
      }
      show({ kind: 'waiting', plan, unsaved });
      for (let i = 0; i < POLLS && turn.current === mine; i++) {
        await sleep(POLL_MS);
        try {
          if (await reader.isDeployed(plan.factory)) {
            show(await verify(plan));
            return;
          }
        } catch {
          // A failed read says nothing about the deploy: ask again.
        }
      }
      show(late);
    },
    [tonConnectUI, reader, verify],
  );

  const copy = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }, []);

  const rows = (plan: FactoryPlan, source?: string) => (
    <dl className={styles.rows}>
      <dt>Owner (your wallet)</dt>
      <dd>{walletForm(plan.owner)}</dd>
      <dt>Fee wallet (treasury)</dt>
      <dd>{walletForm(plan.treasury)}</dd>
      <dt>Refund wallet</dt>
      <dd>your wallet</dd>
      <dt>STON.fi router</dt>
      <dd>{contract(plan.router)}</dd>
      {source && (
        <>
          <dt>Router check</dt>
          <dd>{source}</dd>
        </>
      )}
      <dt>Factory address</dt>
      <dd>{contract(plan.factory)}</dd>
    </dl>
  );

  return (
    <div className={`page page--no-nav ${styles.wrap}`}>
      <h1>Deploy the launchpad factory</h1>
      <p className="muted">
        One time only, on TON mainnet. Your wallet app shows the transaction and you approve it there. No recovery phrase is typed or stored
        anywhere.
      </p>

      {!wallet && (
        <button className="btn-primary" onClick={() => void tonConnectUI.openModal()}>
          Connect your wallet
        </button>
      )}

      {wallet && !onMainnet && <p className={styles.warn}>This wallet is on testnet. Switch it to mainnet and connect again.</p>}

      {state.kind === 'checking' && (
        <p className="loading-pulse">
          {state.beforeSend ? 'Checking the router once more before your wallet opens.' : 'Checking the router and your wallet.'} This takes about ten
          seconds.
        </p>
      )}

      {state.kind === 'ready' && (
        <>
          <div className="card">{rows(state.plan, state.source)}</div>
          <p>
            Your wallet holds {ton(state.balance)} TON. The deploy sends {ton(DEPLOY_VALUE)} TON to the factory.
          </p>
          {state.note && <p className={styles.warn}>{state.note}</p>}
          {state.balance < MIN_DEPLOYER_BALANCE ? (
            <>
              <p className={styles.warn}>
                This wallet needs at least {ton(MIN_DEPLOYER_BALANCE)} TON. Add TON to it, or connect the wallet you funded, then check again.
              </p>
              <button className="btn-secondary" onClick={() => owner && void check(owner)}>
                Check again
              </button>
            </>
          ) : (
            <button className="btn-primary" onClick={() => void deploy(state)}>
              Deploy the factory
            </button>
          )}
        </>
      )}

      {state.kind === 'approve' && <p className="loading-pulse">Open your wallet app and approve the transaction of {ton(DEPLOY_VALUE)} TON.</p>}

      {state.kind === 'waiting' && <p className="loading-pulse">Sent. Waiting for the network to confirm, usually under a minute. Keep this page open.</p>}

      {state.kind === 'late' && (
        <>
          <p className={styles.warn}>The network does not show the factory yet. Do not send again. Wait a minute, then check.</p>
          <p className="muted">
            If you approved it, it can still arrive. If you did not, the request expires at {clock(state.until)} and this page then offers the deploy
            again.
          </p>
          <button className="btn-secondary" onClick={() => owner && void check(owner)}>
            Check again
          </button>
        </>
      )}

      {(state.kind === 'approve' || state.kind === 'waiting' || state.kind === 'late' || state.kind === 'checking' || state.kind === 'error') &&
        state.unsaved && (
        <p className={styles.warn}>
          This browser could not save a note of your request. Do not reload or close this page until it shows the result: after a reload it would
          offer the deploy again while the first one may still arrive.
        </p>
      )}

      {state.kind === 'done' && (
        <>
          <p className={styles.ok}>The factory is deployed and its settings are verified on-chain.</p>
          <div className="card">{rows(state.plan)}</div>
          <button className="btn-primary" onClick={() => void copy(contract(state.plan.factory))}>
            {copied ? 'Copied' : 'Copy the factory address'}
          </button>
          <p>Paste the factory address into the chat with Claude. That is the last step here.</p>
          <a className="btn-ghost" href={`https://tonviewer.com/${contract(state.plan.factory)}`} target="_blank" rel="noreferrer">
            View on Tonviewer
          </a>
        </>
      )}

      {state.kind === 'error' && (
        <>
          <p className={styles.warn}>{state.message}</p>
          <button className="btn-secondary" onClick={() => owner && void check(owner)}>
            Check again
          </button>
        </>
      )}

      {wallet && state.kind !== 'approve' && state.kind !== 'waiting' && (
        <button className="btn-ghost" onClick={() => void tonConnectUI.disconnect()}>
          Use another wallet
        </button>
      )}
    </div>
  );
}
