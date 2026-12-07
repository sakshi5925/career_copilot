import { useDispatch, useSelector } from "react-redux";

export const useJobDispatch = () => useDispatch();

export const useJobSelector = (selector) => useSelector(selector);

export const useJobState = () => useSelector((state) => state.job);

