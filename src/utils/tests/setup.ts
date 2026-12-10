import { mock } from 'bun:test'
import { mockReactNative } from './react-native-mock'
import { thiApiMock } from './thi-api-mocks'
import { storageMock } from './thi-storage-mocks'

const SRC_ROOT = new URL('../../', import.meta.url).pathname

// Expo packages still gate on this during module evaluation.
;(globalThis as typeof globalThis & { __DEV__?: boolean }).__DEV__ ??= true

mockReactNative()
void mock.module('expo-clipboard', () => ({
	setStringAsync: mock(() => Promise.resolve(true))
}))

// Register shared mocks first so sticky Bun mock.module always has complete exports.
mock.module(`${SRC_ROOT}utils/storage.ts`, () => storageMock)
mock.module('@/utils/storage', () => storageMock)
mock.module(`${SRC_ROOT}api/thi-api.ts`, () => thiApiMock)
mock.module('@/api/thi-api', () => thiApiMock)
