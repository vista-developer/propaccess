"use client";

import { useState, type ReactNode } from "react";
import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { registryApi } from "./registry-api";

const reducer = combineReducers({ [registryApi.reducerPath]: registryApi.reducer });

function makeStore() {
  return configureStore({
    reducer,
    middleware: (defaults) => defaults().concat(registryApi.middleware),
  });
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [store] = useState(makeStore);
  return <Provider store={store}>{children}</Provider>;
}
