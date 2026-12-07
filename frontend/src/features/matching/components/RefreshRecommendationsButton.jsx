
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";

import {
    startRecommendationRefresh,
    monitorRefreshTask,
} from "../matchingHooks";

import {
    selectTaskId,
    selectTaskStatus,
    selectRefreshing,
    selectTotalJobs,
    selectProcessedJobs,
    selectFailedJobs,
    selectMatchingError,
} from "../matchingSelectors";

export default function RefreshRecommendationsButton() {
    const dispatch = useDispatch();

    const taskId = useSelector(selectTaskId);
    const taskStatus = useSelector(selectTaskStatus);
    const refreshing = useSelector(selectRefreshing);

    const totalJobs = useSelector(selectTotalJobs);
    const processedJobs = useSelector(selectProcessedJobs);
    const failedJobs = useSelector(selectFailedJobs);
    const error = useSelector(selectMatchingError);

    // Monitor the background task
    useEffect(() => {
        if (!taskId || !refreshing) return;

        const promise = dispatch(monitorRefreshTask(taskId));

        return () => {
            promise.abort();
        };
    }, [taskId, refreshing, dispatch]);

    // Start recommendation refresh
    const handleRefresh = () => {
        dispatch(startRecommendationRefresh());
    };

    const progress = totalJobs > 0
        ? Math.round((processedJobs / totalJobs) * 100)
        : 0;

    return (
        <div className="space-y-3">

            <button
                onClick={handleRefresh}
                disabled={refreshing}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
                {refreshing ? "Refreshing..." : "Refresh Recommendations"}
            </button>

            {refreshing && (
                <div className="rounded-lg border p-4 space-y-3">

                    <p className="font-medium">
                        Status: {taskStatus}
                    </p>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
                        <div
                            className="h-full rounded-full bg-blue-600 transition-all"
                            style={{ width: `${progress}%` }}
                        />
                    </div>

                    <p className="text-sm text-gray-600">
                        {processedJobs} / {totalJobs} jobs processed
                    </p>

                    <p className="text-sm text-gray-600">
                        Failed jobs: {failedJobs}
                    </p>

                </div>
            )}

            {taskStatus === "COMPLETED" && !refreshing && (
                <p className="text-sm font-medium text-green-600">
                    Recommendations refreshed successfully!
                </p>
            )}

            {taskStatus === "FAILED" && (
                <p className="text-sm text-red-600">
                    Recommendation refresh failed.
                </p>
            )}

            {error && (
                <p className="text-sm text-red-600">
                    {error}
                </p>
            )}

        </div>
    );
}
