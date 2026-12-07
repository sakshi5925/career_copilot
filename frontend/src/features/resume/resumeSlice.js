import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { resumeService } from "./resumeService";


function getErrorMessage(error, fallback) {
    return (
        error.response?.data?.detail ||
        error.message ||
        fallback
    );
}

export const uploadResume = createAsyncThunk(
    "resume/upload",
    async (file, { rejectWithValue }) => {
        try {
            return await resumeService.uploadResume(file);
        }
        catch (error) {
            return rejectWithValue(
                getErrorMessage(error, "Resume upload failed")
            );
        }
    }

);

export const analyzeResume = createAsyncThunk(
    "resume/analyze",
    async (resumeId, { rejectWithValue }) => {
        try {
            return await resumeService.analyzeResume(resumeId);
        }
        catch (error) {
            return rejectWithValue(
                getErrorMessage(error, "Resume analysis failed")
            );
        }
    }
);

export const deleteResume = createAsyncThunk(
    "resume/delete",
    async (resumeId, { rejectWithValue }) => {
        try {
            await resumeService.deleteResume(resumeId);
            return resumeId;
        } catch (error) {
            return rejectWithValue(
                getErrorMessage(error, "Failed to delete resume")
            );
        }
    }
);



const resumeSlice = createSlice({
    name: "resume",

    initialState: {
        currentResume: null,
        analysis: null,
        loading: false,
        analyzing: false,
        error: null,
    },

    reducers: {
        clearResumeError(state) {
            state.error = null;
        },
        setCurrentResume(state, action) {
            state.currentResume = action.payload;
            state.analysis = null;
        },
        setCurrentResumeIfUnset(state, action) {
            if (!state.currentResume) {
                state.currentResume = action.payload;
                state.analysis = null;
            }
        },
        clearResumeAnalysis(state) {
            state.analysis = null;
        },
        clearResumeState(state) {
            state.currentResume = null;
            state.analysis = null;
            state.error = null;
        },
    },

    extraReducers: (builder) => {
        builder
            .addCase(uploadResume.pending, (state) => {
                state.loading = true;
                state.error = null;
            })

            .addCase(uploadResume.fulfilled, (state, action) => {
                state.loading = false;
                state.currentResume = action.payload;
                state.analysis = null;
            })

            .addCase(uploadResume.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })

            .addCase(analyzeResume.pending, (state) => {
                state.analyzing = true;
                state.error = null;
            })

            .addCase(analyzeResume.fulfilled, (state, action) => {
                state.analyzing = false;
                state.analysis = action.payload;
            })
            .addCase("auth/logout", (state) => {
                state.currentResume = null;
                state.analysis = null;
                state.loading = false;
                state.analyzing = false;
                state.error = null;
            })
            .addCase("auth/login/fulfilled", (state) => {
                state.currentResume = null;
                state.analysis = null;
                state.loading = false;
                state.analyzing = false;
                state.error = null;
            })
            .addCase("auth/fetchCurrentUser/rejected", (state) => {
                state.currentResume = null;
                state.analysis = null;
                state.loading = false;
                state.analyzing = false;
                state.error = null;
            })

            .addCase(analyzeResume.rejected, (state, action) => {
                state.analyzing = false;
                state.error = action.payload;
            })
            .addCase(deleteResume.fulfilled, (state, action) => {
                const deletedResumeId = action.payload;

                if (state.currentResume?.id === deletedResumeId) {
                    state.currentResume = null;
                    state.analysis = null;
                }

                state.error = null;
            })

            .addCase(deleteResume.rejected, (state, action) => {
                state.error = action.payload;
            });


    },
});


export const {
    clearResumeError,
    clearResumeAnalysis,
    setCurrentResume,
    setCurrentResumeIfUnset,
    clearResumeState,
} = resumeSlice.actions;

export default resumeSlice.reducer;