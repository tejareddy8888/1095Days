import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  FlatList,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { useBLEStore } from '@/stores/bleStore';
import { Button } from '@/components/ui';

interface BleScannerModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function BleScannerModal({ visible, onClose }: BleScannerModalProps) {
  const { 
    initialize, 
    startScan, 
    stopScan, 
    discoveredDevices, 
    isScanning, 
    connectToDevice, 
    status,
    connectedDevice,
    error,
    bluetoothState
  } = useBLEStore();

  useEffect(() => {
    if (visible) {
      initialize();
      startScan();
    } else {
      stopScan();
    }
  }, [visible]);

  const handleConnect = async (device: any) => {
    await connectToDevice(device);
    if (!error) {
      // Small delay to show connection status then close
      setTimeout(onClose, 1000);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.content}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Connect Polar H10</Text>
              <Text style={styles.subtitle}>Status: {bluetoothState}</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color={colors.textPrimary} />
            </Pressable>
          </View>

          {error && <Text style={styles.errorText}>{error}</Text>}

          {status === 'connecting' ? (
            <View style={styles.loadingState}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Connecting to device...</Text>
            </View>
          ) : (
            <FlatList
              data={discoveredDevices}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.list}
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  {isScanning ? (
                    <>
                      <ActivityIndicator color={colors.primary} style={{ marginBottom: spacing.md }} />
                      <Text style={styles.emptyText}>Searching for Polar sensors...</Text>
                    </>
                  ) : (
                    <Text style={styles.emptyText}>No devices found. Ensure your sensor is on.</Text>
                  )}
                </View>
              }
              renderItem={({ item }) => (
                <Pressable
                  style={[
                    styles.deviceRow,
                    connectedDevice?.id === item.id && styles.connectedDeviceRow,
                  ]}
                  onPress={() => handleConnect(item)}
                  testID={`device-row-${item.id}`}
                >
                  <View style={styles.deviceInfo}>
                    <Ionicons name="bluetooth" size={20} color={colors.primary} />
                    <View>
                      <Text style={styles.deviceName}>{item.name || 'Polar Sensor'}</Text>
                      <Text style={styles.deviceId}>{item.id}</Text>
                    </View>
                  </View>
                  {connectedDevice?.id === item.id ? (
                    <Ionicons name="checkmark-circle" size={24} color={colors.primary} />
                  ) : (
                    <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
                  )}
                </Pressable>
              )}
            />
          )}

          <View style={styles.footer}>
            <Button
              title={isScanning ? 'Scanning...' : 'Scan Again'}
              variant="secondary"
              onPress={() => startScan()}
              disabled={isScanning || status === 'connecting'}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  content: {
    backgroundColor: colors.background,
    borderTopLeftRadius: borderRadius.xl * 2,
    borderTopRightRadius: borderRadius.xl * 2,
    height: '70%',
    padding: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  title: {
    ...textStyles.h2,
    color: colors.textPrimary,
  },
  subtitle: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
  },
  closeBtn: {
    padding: spacing.xs,
  },
  list: {
    flexGrow: 1,
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.lg,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  connectedDeviceRow: {
    borderColor: colors.primary,
  },
  deviceInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  deviceName: {
    ...textStyles.h4,
    color: colors.textPrimary,
  },
  deviceId: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
  },
  emptyState: {
    paddingVertical: spacing['7xl'],
    alignItems: 'center',
  },
  emptyText: {
    ...textStyles.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  errorText: {
    ...textStyles.bodySmall,
    color: 'red',
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  loadingState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    ...textStyles.body,
    marginTop: spacing.md,
    color: colors.textSecondary,
  },
  footer: {
    paddingTop: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
