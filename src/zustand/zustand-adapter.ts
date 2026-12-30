import { create } from "zustand"

export interface MStore<T> {
    <U>(selector: (state: T) => U): U
    get(): T
    set(update: Partial<T> | ((state: T) => Partial<T>)): void
    subscribe(listener: (state: T) => void): () => void
}

export function createStore<T extends object>(initialize: (set: MStore<T>["set"]) => T): MStore<T> {
    const store = create<T>()(initialize)
    return Object.assign(store, { get: store.getState, set: store.setState })
}
