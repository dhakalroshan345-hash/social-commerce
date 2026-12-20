# Non-Functional Requirements
NFR-01: Usernames and passwords should be passed to login API and be saved as salted passwords in order to maintain safety.  
NFR-02: JWT secrets and AI credentials should be stored as environmental variables.  
NFR-03: Sensitive information shall be kept confidential and not be stored in local browser storage.
NFR-04: APIs which are protected shall respond with suitable 401 or 403 messages when the user attempts to access them using unauthorized credentials.
NFR-05: All argument values shall be validated prior to making an actual call to the AI tool.
NFR-06: Cart mutations should only be applicable for a given authenticated user.
NFR-07: Product inquiries should verify active status of the product and availability of stock if the context involves purchase or search. 
NFR-08: Front end should support loading, empty, success, retry, and error messages to users. 
NFR-09: Product queries can be initiated even on a standard mobile and desktop viewport size.
NFR-10: All requests to AI system will be bounded with certain timeout period and limit of conversation size.
