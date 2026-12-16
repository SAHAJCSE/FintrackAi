import { useDispatch, useSelector } from 'react-redux';

// Typed/centralized Redux hook wrappers for consistent store access across FinTrack components.
export const useAppDispatch = () => useDispatch();
export const useAppSelector = useSelector;
