import { useState } from 'react';
import { avatarInitials } from '../lib/avatarInitials';
import styles from './TokenAvatar.module.css';

type Props = {
  /** Token name or ticker: without an image the avatar shows its initials. */
  label?: string;
  size?: number;
  imageUrl?: string;
  alt?: string;
  /** Kept for callers that still pass them; the Bandana avatar is neutral grey. */
  emoji?: string;
  color?: string;
};

export function TokenAvatar({ label, size = 40, imageUrl, alt = '' }: Props) {
  // Remember which URL failed, so a new image URL for the same card gets its own try.
  const [failedUrl, setFailedUrl] = useState<string | undefined>();
  if (imageUrl && imageUrl !== failedUrl) {
    return (
      <img
        className={styles.avatarImg}
        src={imageUrl}
        alt={alt}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(imageUrl)}
      />
    );
  }
  return (
    <div className={styles.avatar} style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }} aria-hidden>
      {avatarInitials(label)}
    </div>
  );
}
