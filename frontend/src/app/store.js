import {configureStore} from "@reduxjs/toolkit";
import authReducer from "../features/auth/authSlice";
import resumeReducer from "../features/resume/resumeSlice";
import jobReducer from "@/features/job/jobSlice";
import matchingReducer from "@/features/matching/matchingSlice";

export const store=configureStore(
    {
        reducer:{
            auth: authReducer,
            resume: resumeReducer,
            job: jobReducer,
            matching: matchingReducer,
        }
    }
)