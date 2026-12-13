
import getUserFromToken from "../lib/utils/getUserFromToken.js";

export const protectRoute = async (req, res, next) => {
    try {
        const token = req.cookies?.jwt;

        if (!token) {
            return res.status(401).json({
                error: "Authentication token missing",
            });
        }

        const user = await getUserFromToken(token);

        req.user = user;

        next();

    } catch (error) {
        console.error(
            "Authentication error:",
            error.message
        );

        return res.status(401).json({
            error: "Unauthorized",
        });
    }
};
