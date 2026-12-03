const isValidTitle = (title) => {
    return typeof title === "string" && title.trim().length > 0;
};

const isValidDescription = (description) => {
    return description === undefined || typeof description === "string";
};

export { isValidTitle, isValidDescription };