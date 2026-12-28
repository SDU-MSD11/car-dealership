export interface MapFrameHandle {
    /** Sends a JSON string to the map page. */
    post: (message: string) => void;
}

export interface MapFrameProps {
    html: string;
    /** Raw message string from the map page (validate with parseMapMessage). */
    onMessage: (raw: string) => void;
    /** The page itself could not load. */
    onFailure: () => void;
    testID?: string;
    className?: string;
}
