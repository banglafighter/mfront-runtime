import { create, type StoreApi } from "zustand"
import { devtools, persist, subscribeWithSelector } from "zustand/middleware"

export interface MStore<T> {
    <U>(selector: (state: T) => U): U
    get(): T
    set(update: Partial<T> | ((state: T) => Partial<T>)): void
    subscribe(listener: (state: T, previous: T) => void): () => void
    subscribe<U>(selector: (state: T) => U, listener: (value: U, previous: U) => void, options?: { fireImmediately?: boolean, equalityFn?: (a: U, b: U) => boolean }): () => void
}

export interface StoreOptions {
    persist?: { name: string }
    devtools?: boolean
}

type StoreInitializer<T> = (set: MStore<T>["set"], get: () => T) => T

export function createStore<T extends object>(initialize: StoreInitializer<T>, options: StoreOptions = {}): MStore<T> {
    let creator: (set: StoreApi<T>["setState"], get: () => T, store: StoreApi<T>) => T = initialize
    if (options.persist) {
        creator = persist(creator, options.persist)
    }
    if (options.devtools) {
        creator = devtools(creator)
    }
    const store = create<T>()(subscribeWithSelector(creator))
    return Object.assign(store, { get: store.getState, set: store.setState })
}
