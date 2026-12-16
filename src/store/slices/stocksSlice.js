import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { fetchLiveStockSuggestions } from '../../utils/stockMarketApi.js';

function createEmptyMarketEntry() {
  return {
    items: [],
    updatedAt: '',
    status: 'idle',
    error: null,
  };
}

const initialState = {
  activeMarket: 'IN',
  byMarket: {
    IN: createEmptyMarketEntry(),
    US: createEmptyMarketEntry(),
  },
};

export const fetchStockSuggestions = createAsyncThunk(
  'stocks/fetchStockSuggestions',
  async ({ market = 'IN' } = {}, { signal, rejectWithValue }) => {
    try {
      const data = await fetchLiveStockSuggestions(market, { signal });
      return {
        market,
        suggestions: data.suggestions || [],
        updatedAt: new Date(data.fetchedAt).toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
    } catch (err) {
      return rejectWithValue(err?.message || 'Could not load live stock market quotes right now.');
    }
  },
  {
    condition: ({ market = 'IN', force = false } = {}, { getState }) => {
      const entry = getState()?.stocks?.byMarket?.[market];
      if (!entry) return true;
      // Prevent duplicate concurrent requests for the same market
      if (entry.status === 'loading') return false;
      // Reuse already-loaded market quotes unless user explicitly refreshes/retries
      if (!force && entry.status === 'succeeded' && entry.items.length > 0) return false;
      return true;
    },
  }
);

const stocksSlice = createSlice({
  name: 'stocks',
  initialState,
  reducers: {
    setActiveMarket(state, action) {
      state.activeMarket = action.payload === 'US' ? 'US' : 'IN';
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchStockSuggestions.pending, (state, action) => {
        const market = action.meta.arg?.market === 'US' ? 'US' : 'IN';
        if (!state.byMarket[market]) state.byMarket[market] = createEmptyMarketEntry();
        state.byMarket[market].status = 'loading';
        state.byMarket[market].error = null;
      })
      .addCase(fetchStockSuggestions.fulfilled, (state, action) => {
        const { market, suggestions, updatedAt } = action.payload;
        state.byMarket[market] = {
          items: suggestions,
          updatedAt,
          status: 'succeeded',
          error: null,
        };
      })
      .addCase(fetchStockSuggestions.rejected, (state, action) => {
        const market = action.meta.arg?.market === 'US' ? 'US' : 'IN';
        if (action.meta.aborted) return;
        if (!state.byMarket[market]) state.byMarket[market] = createEmptyMarketEntry();
        state.byMarket[market].status = 'failed';
        state.byMarket[market].error =
          action.payload || action.error?.message || 'Could not load live stock market quotes right now.';
      });
  },
});

export const { setActiveMarket } = stocksSlice.actions;

// Selectors
export const selectActiveMarket = (state) => state.stocks.activeMarket;
export const selectStockMarketEntry = (state, market) =>
  state.stocks.byMarket[market] || createEmptyMarketEntry();

export default stocksSlice.reducer;
