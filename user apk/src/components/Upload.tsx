import React from 'react';
import { Image } from 'react-native';
import { Camera, FileText, FolderPlus, LayoutGrid, X, type LucideIcon } from '@shared/icons';
import { colors, radius, themed } from '@shared/theme';
import { IconButton, T } from '@shared/components/ui';
import { Card, Grid, IconBox, Item } from '@shared/components/blocks';
import { useTx } from '@shared/i18n';
import type { FileItem } from '../store/demo';
import { pickPdf, pickPhoto } from '../utils/photo';

/** Camera, gallery, PDF, and the Health Locker where it makes sense: the four sources in the SOW. */
export function UploadSources({ onFile, onLocker }: { onFile: (file: FileItem) => void; onLocker?: () => void }) {
  const tx = useTx();
  const photo = async (from: 'camera' | 'gallery') => {
    const uri = await pickPhoto(from);
    if (uri) {
      onFile({ uri, name: 'Photo', pdf: false });
    }
  };
  const pdf = async () => {
    const file = await pickPdf();
    if (file) {
      onFile(file);
    }
  };
  const sources: [LucideIcon, string, () => void][] = [
    [Camera, 'Camera', () => photo('camera')],
    [LayoutGrid, 'Gallery', () => photo('gallery')],
    [FileText, 'PDF', pdf],
    ...(onLocker ? ([[FolderPlus, 'Health Locker', onLocker]] as [LucideIcon, string, () => void][]) : []),
  ];
  return (
    <Grid n={sources.length}>
      {sources.map(([icon, title, open]) => (
        <Card key={title} onPress={open} style={styles.source}>
          <IconBox icon={icon} box={40} />
          <T tight size={12} weight={600} style={styles.center} numberOfLines={2}>
            {tx(title)}
          </T>
        </Card>
      ))}
    </Grid>
  );
}

/** One added file with its remove button. */
export function FileRow({ file, text, first, onRemove }: { file: FileItem; text?: string; first?: boolean; onRemove: () => void }) {
  const tx = useTx();
  return (
    <Item
      first={first}
      left={file.pdf ? <IconBox icon={FileText} box={44} /> : <Image source={{ uri: file.uri }} style={styles.thumb} />}
      title={file.pdf ? file.name : tx('Photo added')}
      text={text}
      right={<IconButton icon={X} color={colors.sub} label={tx('Remove')} onPress={onRemove} />}
    />
  );
}

const styles = themed(() => ({
  source: { alignItems: 'center', paddingVertical: 12, paddingHorizontal: 3, minHeight: 98, gap: 7 },
  center: { textAlign: 'center' },
  thumb: { width: 44, height: 44, borderRadius: radius.md },
}));
