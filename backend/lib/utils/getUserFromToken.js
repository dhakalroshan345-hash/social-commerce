
import jwt from "jsonwebtoken";
import User from "../../models/user.model.js";

const getUserFromToken = async (token) => {
    if (!token) {
        throw new Error("Unauthorized: No token provided");
    }

    const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET
    );

    if (!decoded?.userId) {
        throw new Error("Invalid token");
    }

    const user = await User.findById(
        decoded.userId
    ).select("-password");

    if (!user) {
        throw new Error("User not found");
    }

    return user;
};

export default getUserFromToken;
