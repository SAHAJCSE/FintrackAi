import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { readStorage, writeStorage } from '../storage.js';

export const STORAGE_KEY_USERS = 'fintrack_users';
export const STORAGE_KEY_CURRENT_USER = 'fintrack_current_user';

export const defaultUsers = [
  {
    id: 'user_demo_1',
    name: 'Rohan Sharma',
    email: 'rohan@example.com',
    password: 'password123',
    createdAt: '2026-09-01T00:00:00.000Z',
  },
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function getInitialUsers() {
  try {
    const saved = readStorage(STORAGE_KEY_USERS);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
    writeStorage(STORAGE_KEY_USERS, JSON.stringify(defaultUsers));
    return defaultUsers;
  } catch {
    return defaultUsers;
  }
}

export function getInitialCurrentUser() {
  try {
    const saved = readStorage(STORAGE_KEY_CURRENT_USER);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object' && parsed.email) {
        return parsed;
      }
    }
  } catch {
    // fallback to null
  }
  return null;
}

function toSessionUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

function loadUsersList(fallbackUsers) {
  try {
    const saved = readStorage(STORAGE_KEY_USERS);
    const parsed = saved ? JSON.parse(saved) : fallbackUsers;
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : defaultUsers;
  } catch {
    return Array.isArray(fallbackUsers) && fallbackUsers.length > 0 ? fallbackUsers : defaultUsers;
  }
}

const initialUser = getInitialCurrentUser();

const initialState = {
  users: getInitialUsers(),
  currentUser: initialUser,
  isLoggedIn: Boolean(initialUser),
  isRegistering: false,
  status: 'idle',
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCurrentUser(state, action) {
      state.currentUser = action.payload;
      state.isLoggedIn = Boolean(action.payload);
      writeStorage(
        STORAGE_KEY_CURRENT_USER,
        action.payload ? JSON.stringify(action.payload) : null
      );
    },
    setIsLoggedIn(state, action) {
      state.isLoggedIn = Boolean(action.payload);
    },
    setIsRegistering(state, action) {
      state.isRegistering = Boolean(action.payload);
    },
    clearAuthError(state) {
      state.error = null;
      if (state.status === 'failed') state.status = 'idle';
    },
    loginSuccess(state, action) {
      const sessionUser = action.payload;
      state.currentUser = sessionUser;
      state.isLoggedIn = true;
      state.isRegistering = false;
      state.status = 'succeeded';
      state.error = null;
      writeStorage(STORAGE_KEY_CURRENT_USER, JSON.stringify(sessionUser));
    },
    loginFailure(state, action) {
      state.status = 'failed';
      state.error = action.payload || 'Authentication failed.';
    },
    signupSuccess(state, action) {
      const { newUser, updatedUsers } = action.payload;
      const sessionUser = toSessionUser(newUser);
      state.users = updatedUsers;
      state.currentUser = sessionUser;
      state.isLoggedIn = true;
      state.isRegistering = false;
      state.status = 'succeeded';
      state.error = null;
      writeStorage(STORAGE_KEY_USERS, JSON.stringify(updatedUsers));
      writeStorage(STORAGE_KEY_CURRENT_USER, JSON.stringify(sessionUser));
    },
    signupFailure(state, action) {
      state.status = 'failed';
      state.error = action.payload || 'Registration failed.';
    },
    logout(state) {
      state.currentUser = null;
      state.isLoggedIn = false;
      state.isRegistering = false;
      state.status = 'idle';
      state.error = null;
      writeStorage(STORAGE_KEY_CURRENT_USER, null);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUserAsync.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loginUserAsync.fulfilled, (state) => {
        state.status = 'succeeded';
      })
      .addCase(loginUserAsync.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload || action.error?.message || 'Authentication failed.';
      })
      .addCase(signupUserAsync.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(signupUserAsync.fulfilled, (state) => {
        state.status = 'succeeded';
      })
      .addCase(signupUserAsync.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload || action.error?.message || 'Registration failed.';
      });
  },
});

export const {
  setCurrentUser,
  setIsLoggedIn,
  setIsRegistering,
  clearAuthError,
  loginSuccess,
  loginFailure,
  signupSuccess,
  signupFailure,
  logout,
} = authSlice.actions;

// Thunk-style action creators preserving synchronous validation & return values for existing callers
export const authenticateUser = (credentials) => (dispatch, getState) => {
  const existingUsers = loadUsersList(getState().auth.users);

  // Quick demo login when called without email/password
  if (!credentials || (!credentials.email && !credentials.password)) {
    const demoAccount = existingUsers.find((u) => u.email === 'rohan@example.com') || defaultUsers[0];
    const sessionUser = toSessionUser(demoAccount);
    dispatch(loginSuccess(sessionUser));
    return { success: true, user: sessionUser, isDemoLogin: true };
  }

  const cleanEmail = (credentials.email || '').trim().toLowerCase();
  const cleanPassword = (credentials.password || '').trim();

  if (!cleanEmail) {
    const error = 'Please enter your email address.';
    dispatch(loginFailure(error));
    return { success: false, error };
  }
  if (!cleanPassword) {
    const error = 'Please enter your password.';
    dispatch(loginFailure(error));
    return { success: false, error };
  }

  const foundUser = existingUsers.find(
    (u) => (u.email || '').toLowerCase() === cleanEmail
  );

  if (!foundUser) {
    const error = 'No account found with this email. Please check your spelling or create an account.';
    dispatch(loginFailure(error));
    return { success: false, error };
  }

  if (foundUser.password !== cleanPassword) {
    const error = 'Incorrect password. Please try again.';
    dispatch(loginFailure(error));
    return { success: false, error };
  }

  const sessionUser = toSessionUser(foundUser);
  dispatch(loginSuccess(sessionUser));
  return { success: true, user: sessionUser, isDemoLogin: false };
};

export const registerUser = (payload) => (dispatch, getState) => {
  if (!payload) {
    const error = 'Registration details missing.';
    dispatch(signupFailure(error));
    return { success: false, error };
  }

  const cleanName = (payload.name || payload.fullName || '').trim();
  const cleanEmail = (payload.email || '').trim().toLowerCase();
  const cleanPassword = (payload.password || '').trim();

  if (!cleanName) {
    const error = 'Please enter your full name.';
    dispatch(signupFailure(error));
    return { success: false, error };
  }
  if (!cleanEmail) {
    const error = 'Please enter your email address.';
    dispatch(signupFailure(error));
    return { success: false, error };
  }
  if (!EMAIL_REGEX.test(cleanEmail)) {
    const error = 'Please enter a valid email address (e.g. name@domain.com).';
    dispatch(signupFailure(error));
    return { success: false, error };
  }
  if (!cleanPassword || cleanPassword.length < 6) {
    const error = 'Password must be at least 6 characters.';
    dispatch(signupFailure(error));
    return { success: false, error };
  }

  const existingUsers = loadUsersList(getState().auth.users);
  const duplicate = existingUsers.find(
    (u) => (u.email || '').toLowerCase() === cleanEmail
  );
  if (duplicate) {
    const error = 'An account with this email already exists. Please sign in instead.';
    dispatch(signupFailure(error));
    return { success: false, error };
  }

  const newUser = {
    id: `user_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name: cleanName,
    email: cleanEmail,
    password: cleanPassword,
    createdAt: new Date().toISOString(),
  };

  const updatedUsers = [...existingUsers, newUser];
  dispatch(signupSuccess({ newUser, updatedUsers }));
  return { success: true, user: toSessionUser(newUser) };
};

export const loginUserAsync = createAsyncThunk(
  'auth/loginUserAsync',
  async ({ email, password, delay = 250 } = {}, { dispatch, rejectWithValue }) => {
    if (delay > 0) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
    const result = dispatch(authenticateUser({ email, password }));
    if (!result.success) {
      return rejectWithValue(result.error);
    }
    return result;
  },
  {
    condition: (_, { getState }) => getState()?.auth?.status !== 'loading',
  }
);

export const signupUserAsync = createAsyncThunk(
  'auth/signupUserAsync',
  async ({ name, email, password, delay = 300 } = {}, { dispatch, rejectWithValue }) => {
    if (delay > 0) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
    const result = dispatch(registerUser({ name, email, password }));
    if (!result.success) {
      return rejectWithValue(result.error);
    }
    return result;
  },
  {
    condition: (_, { getState }) => getState()?.auth?.status !== 'loading',
  }
);

// Selectors
export const selectAuth = (state) => state.auth;
export const selectUsers = (state) => state.auth.users;
export const selectCurrentUser = (state) => state.auth.currentUser;
export const selectIsLoggedIn = (state) => state.auth.isLoggedIn;
export const selectIsRegistering = (state) => state.auth.isRegistering;
export const selectAuthStatus = (state) => state.auth.status;
export const selectAuthError = (state) => state.auth.error;

export default authSlice.reducer;
