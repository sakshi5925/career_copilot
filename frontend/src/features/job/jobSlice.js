import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { jobService } from "./jobService";

function getErrorMessage(error, fallback) {
    return (
        error.response?.data?.detail ||
        error.message ||
        fallback
    );
}

export const fetchJobs = createAsyncThunk(
    "job/fetchJobs",
    async (_, { rejectWithValue }) => {
        try {
            return await jobService.getUserJobs();
        } catch (error) {
            return rejectWithValue(
                getErrorMessage(error, "Failed to fetch jobs")
            );
        }
    }
);

export const createJob = createAsyncThunk(
    "job/createJob",
    async (jobData, { rejectWithValue }) => {
        try {
            return await jobService.createJob(jobData);
        } catch (error) {
            return rejectWithValue(
                getErrorMessage(error, "Failed to create job")
            );
        }
    }
);



export const deleteJob = createAsyncThunk(
    "job/deleteJob",
    async (jobId, { rejectWithValue }) => {
        try {
            await jobService.deleteJob(jobId);
            return jobId;
        } catch (error) {
            return rejectWithValue(
                getErrorMessage(error, "Failed to delete job")
            );
        }
    }
);

export const fetchJob = createAsyncThunk(
    "job/fetchJob",
    async (jobId, { rejectWithValue }) => {
        try {
            return await jobService.getJob(jobId);
        } catch (error) {
            return rejectWithValue(
                getErrorMessage(error, "Failed to fetch job details")
            );
        }
    }
);

export const updateJob = createAsyncThunk(
    "jobs/updateJob",
    async ({ jobId, jobData }, { rejectWithValue }) => {
        try {
            return await jobService.updateJob(jobId, jobData);
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.detail || "Failed to update job"
            );
        }
    }
);


export const publishJob = createAsyncThunk(
    "job/publishJob",
    async (jobId, { rejectWithValue }) => {
        try {
            return await jobService.publishJob(jobId);
        } catch (error) {
            return rejectWithValue(
                getErrorMessage(error, "Failed to publish job")
            );
        }
    }
);

export const unpublishJob = createAsyncThunk(
    "job/unpublishJob",
    async (jobId, { rejectWithValue }) => {
        try {
            return await jobService.unpublishJob(jobId);
        } catch (error) {
            return rejectWithValue(
                getErrorMessage(error, "Failed to unpublish job")
            );
        }
    }
);

export const discoverJobs = createAsyncThunk(
    "job/discoverJobs",
    async (params = {}, { rejectWithValue }) => {
        try {
            return await jobService.discoverJobs(params);
        } catch (error) {
            return rejectWithValue(
                getErrorMessage(error, "Failed to discover jobs")
            );
        }
    }
);

export const fetchDiscoveredJob = createAsyncThunk(
    "job/fetchDiscoveredJob",
    async (jobId, { rejectWithValue }) => {
        try {
            return await jobService.getDiscoveredJob(jobId);
        } catch (error) {
            return rejectWithValue(
                getErrorMessage(error, "Failed to fetch job details")
            );
        }
    }
);

const jobSlice = createSlice({
    name: "job",

    initialState: {
        jobs: [],
        currentJob: null,
        publishing: false,
        loading: false,
        creating: false,
        updating: false,
        deleting: false,
        detailsLoading: false,
        discoveredJobs: [],
        discovering: false,
        discoveryError: null,

        discoveredJob: null,
        discoveredJobLoading: false,
        discoveredJobError: null,
        error: null,
    },

    reducers: {
        clearJobError(state) {
            state.error = null;
        },

        clearCurrentJob(state) {
            state.currentJob = null;
        },

        clearJobState(state) {
            state.jobs = [];
            state.currentJob = null;
            state.error = null;
        },

        removeDiscoveredJob(state, action) {
            state.discoveredJobs = state.discoveredJobs.filter(
                (job) => job.id !== action.payload
            );
        },
    },

    extraReducers: (builder) => {
        builder
            // Fetch all jobs
            .addCase(fetchJobs.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchJobs.fulfilled, (state, action) => {
                state.loading = false;
                state.jobs = action.payload;
            })
            .addCase(fetchJobs.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })

            // Create a job
            .addCase(createJob.pending, (state) => {
                state.creating = true;
                state.error = null;
            })
            .addCase(createJob.fulfilled, (state, action) => {
                state.creating = false;
                state.jobs.unshift(action.payload);
                state.currentJob = action.payload;
            })
            .addCase(createJob.rejected, (state, action) => {
                state.creating = false;
                state.error = action.payload;
            })

            // Update a job
            .addCase(updateJob.pending, (state) => {
                state.updating = true;
                state.error = null;
            })
            .addCase(updateJob.fulfilled, (state, action) => {
                state.updating = false;

                const updatedJob = action.payload;

                state.jobs = state.jobs.map((job) =>
                    job.id === updatedJob.id ? updatedJob : job
                );

                if (state.currentJob?.id === updatedJob.id) {
                    state.currentJob = updatedJob;
                }
            })
            .addCase(updateJob.rejected, (state, action) => {
                state.updating = false;
                state.error = action.payload;
            })

            // Delete a job
            .addCase(deleteJob.pending, (state) => {
                state.deleting = true;
                state.error = null;
            })
            .addCase(deleteJob.fulfilled, (state, action) => {
                state.deleting = false;

                const deletedJobId = action.payload;

                state.jobs = state.jobs.filter(
                    (job) => job.id !== deletedJobId
                );

                if (state.currentJob?.id === deletedJobId) {
                    state.currentJob = null;
                }
            })
            .addCase(deleteJob.rejected, (state, action) => {
                state.deleting = false;
                state.error = action.payload;
            })

            // Fetch one job
            .addCase(fetchJob.pending, (state) => {
                state.detailsLoading = true;
                state.error = null;
            })
            .addCase(fetchJob.fulfilled, (state, action) => {
                state.detailsLoading = false;
                state.currentJob = action.payload;
            })
            .addCase(fetchJob.rejected, (state, action) => {
                state.detailsLoading = false;
                state.error = action.payload;
            })

            // Publish job
            .addCase(publishJob.pending, (state) => {
                state.publishing = true;
                state.error = null;
            })
            .addCase(publishJob.fulfilled, (state, action) => {
                state.publishing = false;

                state.jobs = state.jobs.map((job) =>
                    job.id === action.payload.id ? action.payload : job
                );

                if (state.currentJob?.id === action.payload.id) {
                    state.currentJob = action.payload;
                }
            })
            .addCase(publishJob.rejected, (state, action) => {
                state.publishing = false;
                state.error = action.payload;
            })

            // Unpublish job
            .addCase(unpublishJob.pending, (state) => {
                state.publishing = true;
                state.error = null;
            })
            .addCase(unpublishJob.fulfilled, (state, action) => {
                state.publishing = false;

                state.jobs = state.jobs.map((job) =>
                    job.id === action.payload.id ? action.payload : job
                );

                if (state.currentJob?.id === action.payload.id) {
                    state.currentJob = action.payload;
                }
            })
            .addCase(unpublishJob.rejected, (state, action) => {
                state.publishing = false;
                state.error = action.payload;
            })
            .addCase(discoverJobs.pending, (state) => {
                state.discovering = true;
                state.discoveryError = null;
            })
            .addCase(discoverJobs.fulfilled, (state, action) => {
                state.discovering = false;
                state.discoveredJobs = action.payload;
            })
            .addCase(discoverJobs.rejected, (state, action) => {
                state.discovering = false;
                state.discoveryError = action.payload;
            })

            .addCase(fetchDiscoveredJob.pending, (state) => {
                state.discoveredJobLoading = true;
                state.discoveredJobError = null;
            })
            .addCase(fetchDiscoveredJob.fulfilled, (state, action) => {
                state.discoveredJobLoading = false;
                state.discoveredJob = action.payload;
            })
            .addCase(fetchDiscoveredJob.rejected, (state, action) => {
                state.discoveredJobLoading = false;
                state.discoveredJobError = action.payload;
            });
    },
});

export const {
    clearJobError,
    clearCurrentJob,
    clearJobState,
    removeDiscoveredJob,
} = jobSlice.actions;

export default jobSlice.reducer;